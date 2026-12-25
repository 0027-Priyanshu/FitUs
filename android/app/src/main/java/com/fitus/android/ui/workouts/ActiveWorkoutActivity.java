package com.fitus.android.ui.workouts;

import android.os.Bundle;
import android.widget.TextView;
import android.widget.Toast;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import com.fitus.android.FitUsApp;
import com.fitus.android.R;
import com.fitus.android.core.api.ApiModels;
import com.fitus.android.core.network.ApiClient;
import com.fitus.android.core.offline.WorkoutDraftDb;
import com.google.android.material.button.MaterialButton;
import retrofit2.Call;
import retrofit2.Callback;
import retrofit2.Response;

public class ActiveWorkoutActivity extends AppCompatActivity {

    private String sessionId;
    private String status = "IN_PROGRESS";
    private TextView tvStatus;
    private MaterialButton btnPauseResume;
    private WorkoutDraftDb draftDb;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_active_workout);
        draftDb = ((FitUsApp) getApplication()).getDraftDb();

        sessionId = getIntent().getStringExtra("session_id");
        String title = getIntent().getStringExtra("session_title");

        TextView tvTitle = findViewById(R.id.tvWorkoutTitle);
        tvStatus = findViewById(R.id.tvSessionStatus);
        btnPauseResume = findViewById(R.id.btnPauseResume);
        MaterialButton btnComplete = findViewById(R.id.btnComplete);
        MaterialButton btnAbandon = findViewById(R.id.btnAbandon);

        if (title != null) tvTitle.setText(title);
        btnPauseResume.setOnClickListener(v -> togglePauseResume());
        btnComplete.setOnClickListener(v -> completeWorkout());
        btnAbandon.setOnClickListener(v -> abandonWorkout());
    }

    private void togglePauseResume() {
        Call<ApiModels.WorkoutSessionDetail> call = "PAUSED".equals(status)
                ? ApiClient.api().resumeSession(sessionId)
                : ApiClient.api().pauseSession(sessionId);
        call.enqueue(new Callback<ApiModels.WorkoutSessionDetail>() {
            @Override
            public void onResponse(@NonNull Call<ApiModels.WorkoutSessionDetail> call, @NonNull Response<ApiModels.WorkoutSessionDetail> resp) {
                if (resp.isSuccessful() && resp.body() != null) {
                    status = resp.body().status;
                    tvStatus.setText(status);
                    btnPauseResume.setText("PAUSED".equals(status) ? "Resume" : "Pause");
                }
            }

            @Override
            public void onFailure(@NonNull Call<ApiModels.WorkoutSessionDetail> call, @NonNull Throwable t) {
                Toast.makeText(ActiveWorkoutActivity.this, "Unable to update session", Toast.LENGTH_SHORT).show();
            }
        });
    }

    private void completeWorkout() {
        ApiClient.api().completeSession(sessionId, new ApiModels.CompleteSessionRequest("Logged on Android", 5))
                .enqueue(new Callback<ApiModels.WorkoutSessionDetail>() {
                    @Override
                    public void onResponse(@NonNull Call<ApiModels.WorkoutSessionDetail> call, @NonNull Response<ApiModels.WorkoutSessionDetail> resp) {
                        if (resp.isSuccessful()) {
                            draftDb.clearSession(sessionId);
                            Toast.makeText(ActiveWorkoutActivity.this, "Workout completed!", Toast.LENGTH_SHORT).show();
                            finish();
                        } else {
                            Toast.makeText(ActiveWorkoutActivity.this, "Log at least one completed set first.", Toast.LENGTH_SHORT).show();
                        }
                    }

                    @Override
                    public void onFailure(@NonNull Call<ApiModels.WorkoutSessionDetail> call, @NonNull Throwable t) {
                        Toast.makeText(ActiveWorkoutActivity.this, "Network error completing workout", Toast.LENGTH_SHORT).show();
                    }
                });
    }

    private void abandonWorkout() {
        ApiClient.api().abandonSession(sessionId).enqueue(new Callback<Void>() {
            @Override
            public void onResponse(@NonNull Call<Void> call, @NonNull Response<Void> resp) {
                draftDb.clearSession(sessionId);
                finish();
            }

            @Override
            public void onFailure(@NonNull Call<Void> call, @NonNull Throwable t) {
                Toast.makeText(ActiveWorkoutActivity.this, "Network error abandoning session", Toast.LENGTH_SHORT).show();
            }
        });
    }
}
