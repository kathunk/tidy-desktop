use reqwest::Client;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone)]
pub struct TidyApiClient {
    client: Client,
    base_url: String,
    token: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ApiTimeEntry {
    pub id: Option<i64>,
    pub client_uuid: Option<String>,
    pub assignment_id: i64,
    pub role_id: Option<i64>,
    pub duration_minutes: f64,
    pub date: String,
    pub notes: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ApiAssignment {
    pub id: i64,
    pub engagement_name: String,
    pub client_name: String,
    pub role_name: Option<String>,
    pub role_id: Option<i64>,
    pub active: bool,
}

#[derive(Debug, Deserialize)]
pub struct ApiError {
    pub message: String,
}

impl TidyApiClient {
    pub fn new(base_url: String) -> Self {
        Self {
            client: Client::new(),
            base_url,
            token: None,
        }
    }

    pub fn set_token(&mut self, token: String) {
        self.token = Some(token);
    }

    pub fn is_authenticated(&self) -> bool {
        self.token.is_some()
    }

    pub fn token(&self) -> Option<&str> {
        self.token.as_deref()
    }

    pub fn base_url(&self) -> &str {
        &self.base_url
    }

    fn auth_header(&self) -> Option<String> {
        self.token.as_ref().map(|t| format!("Bearer {}", t))
    }

    pub async fn get_assignments(&self) -> Result<Vec<ApiAssignment>, String> {
        let url = format!("{}/api/assignments", self.base_url);
        let mut req = self.client.get(&url);
        if let Some(auth) = self.auth_header() {
            req = req.header("Authorization", auth);
        }
        let resp = req.send().await.map_err(|e| e.to_string())?;
        if !resp.status().is_success() {
            return Err(format!("API error: {}", resp.status()));
        }
        resp.json().await.map_err(|e| e.to_string())
    }

    pub async fn create_time_entry(&self, entry: &ApiTimeEntry) -> Result<ApiTimeEntry, String> {
        let url = format!("{}/api/time-entries", self.base_url);
        let mut req = self.client.post(&url).json(entry);
        if let Some(auth) = self.auth_header() {
            req = req.header("Authorization", auth);
        }
        let resp = req.send().await.map_err(|e| e.to_string())?;
        if !resp.status().is_success() {
            let status = resp.status();
            let body = resp.text().await.unwrap_or_default();
            return Err(format!("API error {}: {}", status, body));
        }
        resp.json().await.map_err(|e| e.to_string())
    }

    pub async fn update_time_entry(
        &self,
        id: i64,
        entry: &ApiTimeEntry,
    ) -> Result<ApiTimeEntry, String> {
        let url = format!("{}/api/time-entries/{}", self.base_url, id);
        let mut req = self.client.patch(&url).json(entry);
        if let Some(auth) = self.auth_header() {
            req = req.header("Authorization", auth);
        }
        let resp = req.send().await.map_err(|e| e.to_string())?;
        if !resp.status().is_success() {
            let status = resp.status();
            let body = resp.text().await.unwrap_or_default();
            return Err(format!("API error {}: {}", status, body));
        }
        resp.json().await.map_err(|e| e.to_string())
    }

    pub async fn delete_time_entry(&self, id: i64) -> Result<(), String> {
        let url = format!("{}/api/time-entries/{}", self.base_url, id);
        let mut req = self.client.delete(&url);
        if let Some(auth) = self.auth_header() {
            req = req.header("Authorization", auth);
        }
        let resp = req.send().await.map_err(|e| e.to_string())?;
        if !resp.status().is_success() {
            return Err(format!("API error: {}", resp.status()));
        }
        Ok(())
    }

    pub async fn get_time_entries_since(
        &self,
        since: &str,
    ) -> Result<Vec<ApiTimeEntry>, String> {
        let url = format!("{}/api/time-entries?since={}", self.base_url, since);
        let mut req = self.client.get(&url);
        if let Some(auth) = self.auth_header() {
            req = req.header("Authorization", auth);
        }
        let resp = req.send().await.map_err(|e| e.to_string())?;
        if !resp.status().is_success() {
            return Err(format!("API error: {}", resp.status()));
        }
        resp.json().await.map_err(|e| e.to_string())
    }
}
