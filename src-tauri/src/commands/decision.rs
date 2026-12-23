//! Asks a decision model on this computer which folder a clip belongs in.
//!
//! The model runs in llama.cpp's `llama-server`, which the user starts. See
//! `docs/developer/clip-analysis.md`.

use reqwest::{redirect, Client, Response, Url};
use serde_json::{json, Map, Value};
use std::net::IpAddr;
use std::time::Duration;

use crate::types::{DecisionError, DecisionOption};

const CONNECT_TIMEOUT: Duration = Duration::from_secs(2);
const CHECK_TIMEOUT: Duration = Duration::from_secs(5);
/// A picture takes a few seconds without a graphics card.
const ANSWER_TIMEOUT: Duration = Duration::from_secs(90);

const INSTRUCTIONS: &str = "A video editor is sorting clips into folders. \
These are frames from one clip. Which folder does it belong in?";
/// Lets the model say that no folder fits instead of forcing a choice.
const NO_FOLDER: &str = "None of these";

fn failed(message: impl ToString) -> DecisionError {
    DecisionError::Failed {
        message: message.to_string(),
    }
}

/// The address of `path` on the server, if the server is on this computer.
fn local_url(server_url: &str, path: &str) -> Result<Url, DecisionError> {
    let url = Url::parse(server_url.trim()).map_err(|_| DecisionError::NotLocal)?;
    let host = url.host_str().unwrap_or_default();
    let is_loopback = host == "localhost"
        || host
            .trim_matches(['[', ']'])
            .parse::<IpAddr>()
            .is_ok_and(|ip| ip.is_loopback());
    if url.scheme() != "http" || !is_loopback {
        return Err(DecisionError::NotLocal);
    }
    url.join(path).map_err(failed)
}

/// A client that cannot leave this computer: no proxy and no redirects.
fn client(timeout: Duration) -> Result<Client, DecisionError> {
    Client::builder()
        .no_proxy()
        .redirect(redirect::Policy::none())
        .connect_timeout(CONNECT_TIMEOUT)
        .timeout(timeout)
        .build()
        .map_err(failed)
}

fn request_error(error: reqwest::Error) -> DecisionError {
    if error.is_connect() {
        DecisionError::Unreachable
    } else {
        failed(error)
    }
}

async fn read_json(response: Response) -> Result<Value, DecisionError> {
    let status = response.status();
    if status.as_u16() == 501 {
        // How llama-server refuses a question its model cannot answer.
        return Err(DecisionError::WrongModel);
    }
    let body: Value = response.json().await.map_err(failed)?;
    if status.is_success() {
        Ok(body)
    } else {
        let message = body["error"]["message"].as_str().unwrap_or_default();
        Err(failed(format!("{status} {message}")))
    }
}

/// The name of a model that decides about pictures, from `/v1/models`.
fn model_name(models: &Value) -> Result<String, DecisionError> {
    let model = &models["data"][0];
    let has = |list: &str, kind: &str| {
        model["architecture"][list]
            .as_array()
            .is_some_and(|kinds| kinds.iter().any(|k| k == kind))
    };
    if !has("output_modalities", "decisions") || !has("input_modalities", "image") {
        return Err(DecisionError::WrongModel);
    }
    let id = model["id"].as_str().unwrap_or_default();
    // Started from a file, the id is its whole path.
    let is_path = id.ends_with(".gguf");
    let name = id.rsplit(['/', '\\']).next().filter(|_| is_path);
    Ok(name.unwrap_or(id).to_string())
}

fn question(frames: &[String], options: &[DecisionOption]) -> Value {
    let mut criteria: Map<String, Value> = options
        .iter()
        .map(|o| (o.name.clone(), json!(o.description)))
        .collect();
    criteria.insert(
        NO_FOLDER.to_string(),
        json!("The clip fits none of the other folders"),
    );
    json!({
        "state": null,
        "images": frames,
        "questions": {
            "folder": {
                "type": "choice",
                "instructions": INSTRUCTIONS,
                "criteria": criteria,
            }
        }
    })
}

/// The probability of each option, in the order they were asked.
fn probabilities(answer: &Value, options: &[DecisionOption]) -> Result<Vec<f64>, DecisionError> {
    let given = &answer["answers"]["folder"]["probabilities"];
    options
        .iter()
        .map(|option| given[option.name.as_str()].as_f64())
        .collect::<Option<Vec<f64>>>()
        .ok_or_else(|| failed("The answer has no probabilities"))
}

/// Check that a suitable model is running and return its name.
#[tauri::command]
#[specta::specta]
pub async fn check_decision_model(server_url: String) -> Result<String, DecisionError> {
    let url = local_url(&server_url, "/v1/models")?;
    let response = client(CHECK_TIMEOUT)?
        .get(url)
        .send()
        .await
        .map_err(request_error)?;
    model_name(&read_json(response).await?)
}

/// Ask which folder a clip belongs in. `frames` are JPEG data URLs. Returns the
/// probability of each option. What is missing from 1 means "none of these".
#[tauri::command]
#[specta::specta]
pub async fn choose_folder(
    server_url: String,
    frames: Vec<String>,
    options: Vec<DecisionOption>,
) -> Result<Vec<f64>, DecisionError> {
    let url = local_url(&server_url, "/v1/systemone")?;
    let response = client(ANSWER_TIMEOUT)?
        .post(url)
        .json(&question(&frames, &options))
        .send()
        .await
        .map_err(request_error)?;
    probabilities(&read_json(response).await?, &options)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn option(name: &str, description: Option<&str>) -> DecisionOption {
        DecisionOption {
            name: name.to_string(),
            description: description.map(str::to_string),
        }
    }

    #[test]
    fn frames_only_go_to_this_computer() {
        for ok in [
            "http://127.0.0.1:8080",
            "http://localhost:9000/",
            " http://[::1]:8080 ",
        ] {
            let url = local_url(ok, "/v1/models").unwrap();
            assert_eq!(url.path(), "/v1/models");
        }
        for bad in [
            "",
            "127.0.0.1:8080",
            "https://127.0.0.1",
            "http://192.168.1.4:8080",
            "http://example.com",
            "http://localhost.example.com",
            "http://127.0.0.1@example.com",
            "file:///etc/passwd",
        ] {
            assert_eq!(
                local_url(bad, "/v1/models").unwrap_err(),
                DecisionError::NotLocal,
                "{bad}"
            );
        }
    }

    #[test]
    fn recognises_a_model_that_decides_about_pictures() {
        let models = |id: &str, output: &str, input: &str| {
            json!({"data": [{"id": id, "architecture": {
                "output_modalities": [output], "input_modalities": ["text", input]}}]})
        };
        let hub = models("LiquidAI/d1-2B-GGUF:Q8_0", "decisions", "image");
        assert_eq!(model_name(&hub).unwrap(), "LiquidAI/d1-2B-GGUF:Q8_0");
        let file = models("/models/d1-2B-Q8_0.gguf", "decisions", "image");
        assert_eq!(model_name(&file).unwrap(), "d1-2B-Q8_0.gguf");
        for wrong in [
            models("chat", "text", "image"),
            models("words-only", "decisions", "audio"),
            json!({"data": []}),
        ] {
            assert_eq!(model_name(&wrong), Err(DecisionError::WrongModel));
        }
    }

    #[test]
    fn asks_about_every_folder_and_reads_the_answer_in_order() {
        let options = [
            option("Interviews", Some("Someone talking")),
            option("Food", None),
        ];
        let asked = question(&["data:image/jpeg;base64,AA==".to_string()], &options);
        let criteria = &asked["questions"]["folder"]["criteria"];
        assert_eq!(criteria["Interviews"], "Someone talking");
        assert!(criteria["Food"].is_null());
        assert!(criteria[NO_FOLDER].is_string());

        let answer = json!({"answers": {"folder": {"probabilities":
            {"Food": 0.7, "Interviews": 0.2, NO_FOLDER: 0.1}}}});
        assert_eq!(probabilities(&answer, &options), Ok(vec![0.2, 0.7]));
        assert!(probabilities(&json!({}), &options).is_err());
    }

    /// Needs a running server, so it is ignored by default. Run it with:
    /// `cargo test real_server -- --ignored`
    #[test]
    #[ignore]
    fn real_server() {
        let server = std::env::var("SORTIE_DECISION_SERVER")
            .unwrap_or_else(|_| crate::types::DEFAULT_DECISION_SERVER.to_string());
        // One grey pixel.
        let frame = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNoAAAAggCBd81ytgAAAABJRU5ErkJggg==".to_string();
        tauri::async_runtime::block_on(async {
            let name = check_decision_model(server.clone()).await.unwrap();
            let options = vec![option("Interviews", Some("Someone talking"))];
            let answer = choose_folder(server, vec![frame], options).await.unwrap();
            println!("{name}: {answer:?}");
            assert!((0.0..=1.0).contains(&answer[0]));
        });
    }
}
