use around_the_world_backend::{api::build_router, state::AppState};
use axum::{
    body::Body,
    http::{Request, StatusCode},
};
use http_body_util::BodyExt;
use serde_json::{Value, json};
use std::path::PathBuf;
use std::sync::Arc;
use tower::ServiceExt;

fn test_app() -> axum::Router {
    let tmp = PathBuf::from(format!("/tmp/atw_test_{}.json", uuid::Uuid::now_v7()));
    let state = Arc::new(AppState::load("http://localhost:3000/pair".into(), tmp));
    build_router(state)
}

async fn json_body(res: axum::response::Response) -> Value {
    let bytes = res.into_body().collect().await.unwrap().to_bytes();
    serde_json::from_slice(&bytes).unwrap()
}

#[tokio::test]
async fn ready_reports_all_195_countries() {
    let app = test_app();
    let res = app
        .oneshot(Request::builder().uri("/health/ready").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::OK);
    let body = json_body(res).await;
    assert_eq!(body["flags_loaded"], 195);
    assert_eq!(body["continents_loaded"], 6);
}

#[tokio::test]
async fn explore_and_quiz_unlocks_passport_stamp() {
    let app = test_app();

    // Explore JP (mastery 0 -> 1)
    let res = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/v1/children/guest-default/explore/JP")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::OK);

    // Start quiz on asia-east subregion
    let res_s = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/v1/children/guest-default/sessions")
                .header("content-type", "application/json")
                .body(Body::from(
                    json!({"mode": "listen_pick", "scope": {"type": "level", "level_id": "asia-east"}}).to_string(),
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_s.status(), StatusCode::CREATED);
    let sess = json_body(res_s).await;
    let sid = sess["data"]["session_id"].as_str().unwrap();

    // Submit correct answer for JP -> mastery 1 -> 2 -> stamp unlocked!
    let res_a = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!("/api/v1/children/guest-default/sessions/{sid}/attempts"))
                .header("content-type", "application/json")
                .body(Body::from(
                    json!({
                        "question_index": 0,
                        "target_iso2": "JP",
                        "selected_iso2": "JP",
                        "wrong_attempts_before_correct": 0,
                        "hint_used": false,
                        "response_time_ms": 1800
                    })
                    .to_string(),
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_a.status(), StatusCode::OK);
    let ans = json_body(res_a).await;
    assert_eq!(ans["data"]["flag_progress"]["new_mastery"], 2);
    assert_eq!(ans["data"]["flag_progress"]["stamp_unlocked"], true);
}

#[tokio::test]
async fn create_child_profile_binds_independent_score_and_stamps() {
    let app = test_app();

    let res = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/v1/children")
                .header("content-type", "application/json")
                .body(Body::from(
                    json!({"nickname": "Rafa", "age_years": 6, "gender": "boy"}).to_string(),
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::CREATED);
    let body = json_body(res).await;
    assert_eq!(body["data"]["nickname"], "Rafa");
    assert_eq!(body["data"]["age_years"], 6);
    assert_eq!(body["data"]["age_group"], "5-7");
    assert_eq!(body["data"]["gender"], "boy");
    assert_eq!(body["data"]["profile_completed"], true);
    assert_eq!(body["data"]["total_stars"], 0);

    let child_id = body["data"]["id"].as_str().unwrap().to_string();

    // Before exploring any flag in Asia, continent quiz has 0 questions
    let res_empty = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!("/api/v1/children/{child_id}/sessions"))
                .header("content-type", "application/json")
                .body(Body::from(
                    json!({"mode": "listen_pick", "scope": {"type": "continent", "continent_slug": "asia"}}).to_string(),
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_empty.status(), StatusCode::CREATED);
    assert_eq!(json_body(res_empty).await["data"]["questions"].as_array().unwrap().len(), 0);

    // Age 6 requires 6 explored Asian flags: exploring only 2 still keeps quiz locked
    for iso in ["ID", "JP"] {
        let r = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/v1/children/{child_id}/explore/{iso}"))
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(r.status(), StatusCode::OK);
        let j = json_body(r).await;
        assert_eq!(j["data"]["min_required"], 6);
        assert_eq!(j["data"]["achievement_unlocked"], false);
    }

    // Explore 4 more Asian flags -> reaches 6 (unlocked + achievement!)
    let six_asia = ["ID", "JP", "KR", "TH", "SG", "MY"];
    for (idx, iso) in ["KR", "TH", "SG", "MY"].iter().enumerate() {
        let r = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/v1/children/{child_id}/explore/{iso}"))
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(r.status(), StatusCode::OK);
        let j = json_body(r).await;
        assert_eq!(j["data"]["achievement_unlocked"], idx == 3);
        assert_eq!(j["data"]["is_first_unlock"], idx == 3);
    }

    // Earn stars via quiz attempt then reset only this child
    let res_s = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!("/api/v1/children/{child_id}/sessions"))
                .header("content-type", "application/json")
                .body(Body::from(
                    json!({"mode": "listen_pick", "scope": {"type": "continent", "continent_slug": "asia"}}).to_string(),
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    let sess = json_body(res_s).await;
    let qs = sess["data"]["questions"].as_array().unwrap();
    assert_eq!(qs.len(), 6);
    for q in qs {
        let t = q["target_iso2"].as_str().unwrap();
        assert!(six_asia.contains(&t));
        let opts = q["options"].as_array().unwrap();
        assert!(opts.len() >= 3 && opts.len() <= 4);
        for o in opts {
            let code = o["iso2"].as_str().unwrap();
            assert!(six_asia.contains(&code));
        }
    }
    let sid = sess["data"]["session_id"].as_str().unwrap();
    let target = qs[0]["target_iso2"].as_str().unwrap();

    let _ = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!("/api/v1/children/{child_id}/sessions/{sid}/attempts"))
                .header("content-type", "application/json")
                .body(Body::from(
                    json!({
                        "question_index": 0,
                        "target_iso2": target,
                        "selected_iso2": target,
                        "wrong_attempts_before_correct": 0,
                        "hint_used": false,
                        "response_time_ms": 1200
                    })
                    .to_string(),
                ))
                .unwrap(),
        )
        .await
        .unwrap();

    // Reset this child -> stars back to 0 and stamps cleared
    let res_reset = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!("/api/v1/children/{child_id}/reset"))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_reset.status(), StatusCode::OK);
    assert_eq!(json_body(res_reset).await["data"]["total_stars"], 0);

    // Completing Memory Match awards +1 star
    let res_mem = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!("/api/v1/children/{child_id}/memory-complete"))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_mem.status(), StatusCode::OK);
    let mem_json = json_body(res_mem).await;
    assert_eq!(mem_json["data"]["stars_earned"], 1);
    assert_eq!(mem_json["data"]["total_stars"], 1);

    // Reset all children -> returns count >= 2
    let res_all = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/v1/children/reset-all")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_all.status(), StatusCode::OK);
    assert!(json_body(res_all).await["data"]["reset_children_count"].as_u64().unwrap() >= 2);

    // Deleting guest-default must be rejected
    let res_del_default = app
        .clone()
        .oneshot(
            Request::builder()
                .method("DELETE")
                .uri("/api/v1/children/guest-default")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_del_default.status(), StatusCode::BAD_REQUEST);

    // Delete created child profile -> 200 OK, subsequent GET -> 404
    let res_del = app
        .clone()
        .oneshot(
            Request::builder()
                .method("DELETE")
                .uri(format!("/api/v1/children/{child_id}"))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_del.status(), StatusCode::OK);
    assert_eq!(json_body(res_del).await["data"]["deleted_child_id"], child_id);

    let res_missing = app
        .clone()
        .oneshot(
            Request::builder()
                .method("GET")
                .uri(format!("/api/v1/children/{child_id}"))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_missing.status(), StatusCode::NOT_FOUND);

    // Create 2 more children then delete all created profiles
    for name in ["Aira", "Bima"] {
        let _ = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/v1/children")
                    .header("content-type", "application/json")
                    .body(Body::from(
                        json!({"nickname": name, "age_years": 4, "gender": "girl"}).to_string(),
                    ))
                    .unwrap(),
            )
            .await
            .unwrap();
    }

    let res_del_all = app
        .clone()
        .oneshot(
            Request::builder()
                .method("DELETE")
                .uri("/api/v1/children")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_del_all.status(), StatusCode::OK);
    assert_eq!(json_body(res_del_all).await["data"]["deleted_children_count"], 2);

    let res_list = app
        .oneshot(
            Request::builder()
                .method("GET")
                .uri("/api/v1/children")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    let list_json = json_body(res_list).await;
    assert_eq!(list_json["data"].as_array().unwrap().len(), 1);
    assert_eq!(list_json["data"][0]["id"], "guest-default");
}

#[tokio::test]
async fn age_thresholds_and_recurring_explore_achievements() {
    let app = test_app();

    // 1. Age 4 child -> min 2, achievement triggers at 2, 4, 6 (never on duplicate click)
    let r4 = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/v1/children")
                .header("content-type", "application/json")
                .body(Body::from(
                    json!({"nickname": "Faza", "age_years": 4, "gender": "girl"}).to_string(),
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    let id4 = json_body(r4).await["data"]["id"].as_str().unwrap().to_string();

    let asia_flags = ["ID", "JP", "KR", "TH", "SG", "MY", "VN", "PH"];
    let mut unlocked_at = Vec::new();
    for iso in &asia_flags[..6] {
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/v1/children/{id4}/explore/{iso}"))
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        let body = json_body(res).await;
        assert_eq!(body["data"]["min_required"], 2);
        if body["data"]["achievement_unlocked"] == true {
            unlocked_at.push(body["data"]["continent_explored_count"].as_u64().unwrap());
        }
    }
    assert_eq!(unlocked_at, vec![2, 4, 6]);

    // Re-clicking an already explored flag must NOT trigger achievement again
    let dup = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!("/api/v1/children/{id4}/explore/ID"))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    let dup_body = json_body(dup).await;
    assert_eq!(dup_body["data"]["newly_explored"], false);
    assert_eq!(dup_body["data"]["achievement_unlocked"], false);

    // 2. Age 5 child -> min 4, quiz locked at 3, unlocked at 4, achievement at 4 & 8
    let r5 = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/v1/children")
                .header("content-type", "application/json")
                .body(Body::from(
                    json!({"nickname": "Fata", "age_years": 5, "gender": "boy"}).to_string(),
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    let id5 = json_body(r5).await["data"]["id"].as_str().unwrap().to_string();

    for iso in &asia_flags[..3] {
        let _ = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/v1/children/{id5}/explore/{iso}"))
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
    }
    // At 3 explored flags, age 5 continent quiz is still locked (0 questions)
    let locked_quiz = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!("/api/v1/children/{id5}/sessions"))
                .header("content-type", "application/json")
                .body(Body::from(
                    json!({"mode": "listen_pick", "scope": {"type": "continent", "continent_slug": "asia"}}).to_string(),
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(json_body(locked_quiz).await["data"]["questions"].as_array().unwrap().len(), 0);

    // Explore 4th -> unlocks quiz & triggers first achievement; 8th -> triggers second achievement!
    let mut unlocked_at_5 = Vec::new();
    for iso in &asia_flags[3..8] {
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/v1/children/{id5}/explore/{iso}"))
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        let body = json_body(res).await;
        assert_eq!(body["data"]["min_required"], 4);
        if body["data"]["achievement_unlocked"] == true {
            unlocked_at_5.push(body["data"]["continent_explored_count"].as_u64().unwrap());
        }
    }
    assert_eq!(unlocked_at_5, vec![4, 8]);
}

#[tokio::test]
async fn flag_builder_complete_awards_stars_and_marks_explored() {
    let app = test_app();

    let res_builder = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/v1/children/guest-default/builder-complete")
                .header("content-type", "application/json")
                .body(Body::from(
                    json!({"built_iso2": ["ID", "JP", "CH", "INVALID"]}).to_string(),
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_builder.status(), StatusCode::OK);
    let body = json_body(res_builder).await;
    assert_eq!(body["data"]["stars_earned"], 2);
    assert_eq!(body["data"]["total_stars"], 2);
    assert_eq!(body["data"]["built_count"], 3);
    assert_eq!(body["data"]["newly_explored_count"], 3);

    // Calling again with same flags still awards stars for replay but does not double-count newly explored
    let res_again = app
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/v1/children/guest-default/builder-complete")
                .header("content-type", "application/json")
                .body(Body::from(json!({"built_iso2": ["ID"]}).to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_again.status(), StatusCode::OK);
    let body2 = json_body(res_again).await;
    assert_eq!(body2["data"]["total_stars"], 4);
    assert_eq!(body2["data"]["newly_explored_count"], 0);
}

#[tokio::test]
async fn postgres_state_repository_persists_across_reloads() {
    let db_url = std::env::var("TEST_DATABASE_URL")
        .or_else(|_| std::env::var("DATABASE_URL"))
        .unwrap_or_default();
    if db_url.trim().is_empty() {
        return;
    }

    use around_the_world_backend::storage::{PostgresStateRepository, SeedCatalogRepository};

    let repo = Arc::new(
        PostgresStateRepository::connect(&db_url, None, true)
            .await
            .expect("connect aroundtheworld postgres repo"),
    );
    let state = Arc::new(
        AppState::with_repositories_async(
            "http://localhost:3005/pair".into(),
            Arc::new(SeedCatalogRepository::load_embedded()),
            repo,
        )
        .await,
    );
    let app = build_router(state);

    let res = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/v1/children")
                .header("content-type", "application/json")
                .body(Body::from(
                    json!({"nickname": "ATWPGKid", "age_years": 5, "gender": "boy"}).to_string(),
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::CREATED);
    let child_id = json_body(res).await["data"]["id"]
        .as_str()
        .unwrap()
        .to_string();

    let res_build = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!("/api/v1/children/{child_id}/builder-complete"))
                .header("content-type", "application/json")
                .body(Body::from(json!({"built_iso2": ["ID", "JP"]}).to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_build.status(), StatusCode::OK);

    // Reload fresh AppState from PostgreSQL to verify persistence
    let repo2 = Arc::new(
        PostgresStateRepository::connect(&db_url, None, true)
            .await
            .expect("reconnect aroundtheworld postgres repo"),
    );
    let state2 = Arc::new(
        AppState::with_repositories_async(
            "http://localhost:3005/pair".into(),
            Arc::new(SeedCatalogRepository::load_embedded()),
            repo2,
        )
        .await,
    );
    let app2 = build_router(state2);

    let res_get = app2
        .clone()
        .oneshot(
            Request::builder()
                .method("GET")
                .uri(format!("/api/v1/children/{child_id}"))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_get.status(), StatusCode::OK);
    assert_eq!(json_body(res_get).await["data"]["total_stars"], 2);

    // Cleanup test child
    let _ = app2
        .oneshot(
            Request::builder()
                .method("DELETE")
                .uri(format!("/api/v1/children/{child_id}"))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
}

#[tokio::test]
async fn world_scope_quiz_and_explored_flags_enforce_age_minimum() {
    let app = test_app();

    // Create age-5 child -> min_required = 4 flags
    let res = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri("/api/v1/children")
                .header("content-type", "application/json")
                .body(Body::from(
                    json!({"nickname": "Nadia", "age_years": 5, "gender": "girl"}).to_string(),
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::CREATED);
    let child_id = json_body(res).await["data"]["id"]
        .as_str()
        .unwrap()
        .to_string();

    // Explore only 2 flags across different continents -> still below min 4
    for iso in ["ID", "FR"] {
        let res_exp = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/v1/children/{child_id}/explore/{iso}"))
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res_exp.status(), StatusCode::OK);
    }

    let res_flags_2 = app
        .clone()
        .oneshot(
            Request::builder()
                .uri(format!("/api/v1/flags?explored_only=true&child_id={child_id}"))
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_flags_2.status(), StatusCode::OK);
    assert_eq!(
        json_body(res_flags_2).await["data"]
            .as_array()
            .unwrap()
            .len(),
        2
    );

    let res_locked = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!("/api/v1/children/{child_id}/sessions"))
                .header("content-type", "application/json")
                .body(Body::from(
                    json!({"mode": "listen_pick", "scope": {"type": "world"}}).to_string(),
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_locked.status(), StatusCode::CREATED);
    assert_eq!(
        json_body(res_locked).await["data"]["questions"]
            .as_array()
            .unwrap()
            .len(),
        0
    );

    // Explore 2 more flags (total 4 across continents) -> world quiz unlocks!
    for iso in ["JP", "BR"] {
        let res_exp = app
            .clone()
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/v1/children/{child_id}/explore/{iso}"))
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(res_exp.status(), StatusCode::OK);
    }

    let res_unlocked = app
        .clone()
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(format!("/api/v1/children/{child_id}/sessions"))
                .header("content-type", "application/json")
                .body(Body::from(
                    json!({"mode": "listen_pick", "scope": {"type": "world"}}).to_string(),
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res_unlocked.status(), StatusCode::CREATED);
    let body = json_body(res_unlocked).await;
    let questions = body["data"]["questions"].as_array().unwrap();
    assert!(!questions.is_empty());
    let allowed = ["ID", "FR", "JP", "BR"];
    for q in questions {
        let target = q["target_iso2"].as_str().unwrap();
        assert!(allowed.contains(&target), "unexpected target {target}");
    }
}
