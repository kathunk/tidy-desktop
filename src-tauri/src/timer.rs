use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TimerInfo {
    pub assignment_id: i64,
    pub role_id: Option<i64>,
    pub assignment_label: String,
    pub role_label: Option<String>,
    pub started_at: String,
    pub paused_at: Option<String>,
    pub accumulated_seconds: i64,
    pub status: String,
    pub elapsed_seconds: i64,
}

#[derive(Debug)]
pub struct Timer {
    pub assignment_id: i64,
    pub role_id: Option<i64>,
    pub assignment_label: String,
    pub role_label: Option<String>,
    pub started_at: DateTime<Utc>,
    pub paused_at: Option<DateTime<Utc>>,
    pub accumulated_seconds: i64,
    pub status: TimerStatus,
}

#[derive(Debug, Clone, PartialEq)]
pub enum TimerStatus {
    Running,
    Paused,
}

impl Timer {
    pub fn new(
        assignment_id: i64,
        role_id: Option<i64>,
        assignment_label: String,
        role_label: Option<String>,
    ) -> Self {
        Self {
            assignment_id,
            role_id,
            assignment_label,
            role_label,
            started_at: Utc::now(),
            paused_at: None,
            accumulated_seconds: 0,
            status: TimerStatus::Running,
        }
    }

    pub fn restore(
        assignment_id: i64,
        role_id: Option<i64>,
        assignment_label: String,
        role_label: Option<String>,
        started_at: DateTime<Utc>,
        paused_at: Option<DateTime<Utc>>,
        accumulated_seconds: i64,
        status: TimerStatus,
    ) -> Self {
        Self {
            assignment_id,
            role_id,
            assignment_label,
            role_label,
            started_at,
            paused_at,
            accumulated_seconds,
            status,
        }
    }

    pub fn elapsed_seconds(&self) -> i64 {
        match self.status {
            TimerStatus::Running => {
                let now = Utc::now();
                let running_seconds = (now - self.started_at).num_seconds();
                self.accumulated_seconds + running_seconds
            }
            TimerStatus::Paused => self.accumulated_seconds,
        }
    }

    pub fn pause(&mut self) {
        if self.status == TimerStatus::Running {
            let now = Utc::now();
            let running_seconds = (now - self.started_at).num_seconds();
            self.accumulated_seconds += running_seconds;
            self.paused_at = Some(now);
            self.status = TimerStatus::Paused;
        }
    }

    pub fn resume(&mut self) {
        if self.status == TimerStatus::Paused {
            self.started_at = Utc::now();
            self.paused_at = None;
            self.status = TimerStatus::Running;
        }
    }

    pub fn stop(&self) -> f64 {
        let total_seconds = self.elapsed_seconds();
        total_seconds as f64 / 60.0
    }

    pub fn to_info(&self) -> TimerInfo {
        TimerInfo {
            assignment_id: self.assignment_id,
            role_id: self.role_id,
            assignment_label: self.assignment_label.clone(),
            role_label: self.role_label.clone(),
            started_at: self.started_at.to_rfc3339(),
            paused_at: self.paused_at.map(|p| p.to_rfc3339()),
            accumulated_seconds: self.accumulated_seconds,
            status: match self.status {
                TimerStatus::Running => "running".to_string(),
                TimerStatus::Paused => "paused".to_string(),
            },
            elapsed_seconds: self.elapsed_seconds(),
        }
    }
}

pub struct TimerManager {
    pub current: Mutex<Option<Timer>>,
}

impl TimerManager {
    pub fn new() -> Self {
        Self {
            current: Mutex::new(None),
        }
    }
}
