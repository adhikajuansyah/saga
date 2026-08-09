def test_login_success(client, superuser_token):
    assert superuser_token

    response = client.get("/auth/me", headers={"Authorization": f"Bearer {superuser_token}"})
    assert response.status_code == 200
    assert response.json()["username"] == "admin@saga.com"
    assert response.json()["role"] == "superuser"


def test_login_invalid_credentials(client, superuser_token):
    response = client.post(
        "/auth/login",
        data={"username": "admin@saga.com", "password": "wrong"},
    )
    assert response.status_code == 401


def test_me_requires_auth(client):
    response = client.get("/auth/me")
    assert response.status_code == 401
