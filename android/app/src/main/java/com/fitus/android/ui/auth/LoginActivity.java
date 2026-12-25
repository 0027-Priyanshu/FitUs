package com.fitus.android.ui.auth;

import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.TextView;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import com.fitus.android.FitUsApp;
import com.fitus.android.R;
import com.fitus.android.core.api.ApiModels;
import com.fitus.android.core.network.ApiClient;
import com.fitus.android.core.storage.SecureTokenStore;
import com.fitus.android.ui.main.MainActivity;
import com.google.android.material.button.MaterialButton;
import com.google.android.material.textfield.TextInputEditText;
import retrofit2.Call;
import retrofit2.Callback;
import retrofit2.Response;

public class LoginActivity extends AppCompatActivity {

    private SecureTokenStore tokenStore;
    private TextInputEditText inputEmail;
    private TextInputEditText inputPassword;
    private TextView tvError;
    private MaterialButton btnLogin;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        tokenStore = ((FitUsApp) getApplication()).getTokenStore();
        setContentView(R.layout.activity_login);

        inputEmail = findViewById(R.id.inputEmail);
        inputPassword = findViewById(R.id.inputPassword);
        tvError = findViewById(R.id.tvError);
        btnLogin = findViewById(R.id.btnLogin);

        btnLogin.setOnClickListener(v -> attemptLogin());

        // Attempt silent refresh if encrypted refresh cookie exists
        if (tokenStore.getRefreshCookie() != null) {
            tryRestoreSession();
        }
    }

    private void tryRestoreSession() {
        ApiClient.api().refresh().enqueue(new Callback<ApiModels.TokenResponse>() {
            @Override
            public void onResponse(@NonNull Call<ApiModels.TokenResponse> call, @NonNull Response<ApiModels.TokenResponse> response) {
                if (response.isSuccessful() && response.body() != null && response.body().accessToken != null) {
                    tokenStore.setAccessToken(response.body().accessToken);
                    openMain();
                } else {
                    tokenStore.clearAll();
                }
            }

            @Override
            public void onFailure(@NonNull Call<ApiModels.TokenResponse> call, @NonNull Throwable t) {
                // Stay on login screen
            }
        });
    }

    private void attemptLogin() {
        String email = inputEmail.getText() != null ? inputEmail.getText().toString().trim() : "";
        String password = inputPassword.getText() != null ? inputPassword.getText().toString() : "";
        if (email.isEmpty() || password.isEmpty()) {
            showError("Enter email and password.");
            return;
        }
        tvError.setVisibility(View.GONE);
        btnLogin.setEnabled(false);

        ApiClient.api().login(new ApiModels.LoginRequest(email, password)).enqueue(new Callback<ApiModels.TokenResponse>() {
            @Override
            public void onResponse(@NonNull Call<ApiModels.TokenResponse> call, @NonNull Response<ApiModels.TokenResponse> response) {
                btnLogin.setEnabled(true);
                if (response.isSuccessful() && response.body() != null && response.body().accessToken != null) {
                    tokenStore.setAccessToken(response.body().accessToken);
                    if (response.body().user != null && response.body().user.displayName != null) {
                        tokenStore.setDisplayName(response.body().user.displayName);
                    }
                    openMain();
                } else {
                    showError("Invalid credentials or unverified email (" + response.code() + ").");
                }
            }

            @Override
            public void onFailure(@NonNull Call<ApiModels.TokenResponse> call, @NonNull Throwable t) {
                btnLogin.setEnabled(true);
                showError("Network error: " + t.getMessage());
            }
        });
    }

    private void showError(String message) {
        tvError.setText(message);
        tvError.setVisibility(View.VISIBLE);
    }

    private void openMain() {
        startActivity(new Intent(this, MainActivity.class));
        finish();
    }
}
