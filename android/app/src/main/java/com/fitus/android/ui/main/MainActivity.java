package com.fitus.android.ui.main;

import android.content.Intent;
import android.os.Bundle;
import android.widget.TextView;
import android.widget.Toast;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import com.fitus.android.FitUsApp;
import com.fitus.android.R;
import com.fitus.android.core.api.ApiModels;
import com.fitus.android.core.network.ApiClient;
import com.fitus.android.core.storage.SecureTokenStore;
import com.fitus.android.ui.auth.LoginActivity;
import com.fitus.android.ui.workouts.ActiveWorkoutActivity;
import com.google.android.material.button.MaterialButton;
import java.util.UUID;
import retrofit2.Call;
import retrofit2.Callback;
import retrofit2.Response;

public class MainActivity extends AppCompatActivity {

    private SecureTokenStore tokenStore;
    private TextView tvGreeting;
    private TextView tvLevelXp;
    private TextView tvTodayWorkout;
    private TextView tvAnalytics;
    private TextView tvNutrition;
    private TextView tvAiStatus;
    private String activePlanId;
    private String todayDayId;
    private String todayTitle = "Quick Workout";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        tokenStore = ((FitUsApp) getApplication()).getTokenStore();
        setContentView(R.layout.activity_main);

        tvGreeting = findViewById(R.id.tvGreeting);
        tvLevelXp = findViewById(R.id.tvLevelXp);
        tvTodayWorkout = findViewById(R.id.tvTodayWorkout);
        tvAnalytics = findViewById(R.id.tvAnalytics);
        tvNutrition = findViewById(R.id.tvNutrition);
        tvAiStatus = findViewById(R.id.tvAiStatus);

        tvGreeting.setText("Welcome, " + tokenStore.getDisplayName());

        MaterialButton btnStart = findViewById(R.id.btnStartWorkout);
        btnStart.setOnClickListener(v -> startOrResumeWorkout());

        MaterialButton btnLogout = findViewById(R.id.btnLogout);
        btnLogout.setOnClickListener(v -> logout());

        loadDashboardData();
    }

    private void loadDashboardData() {
        ApiClient.api().gamificationSummary().enqueue(new Callback<ApiModels.GamificationSummary>() {
            @Override
            public void onResponse(@NonNull Call<ApiModels.GamificationSummary> call, @NonNull Response<ApiModels.GamificationSummary> resp) {
                if (resp.isSuccessful() && resp.body() != null) {
                    ApiModels.GamificationSummary s = resp.body();
                    tvLevelXp.setText("Level " + s.currentLevel + " • " + s.totalXp + " XP • "
                            + s.currentDailyStreak + "d streak • " + s.unlockedCount + "/" + s.totalAchievements + " badges");
                }
            }

            @Override
            public void onFailure(@NonNull Call<ApiModels.GamificationSummary> call, @NonNull Throwable t) {
                tvLevelXp.setText("Unable to load XP summary");
            }
        });

        ApiClient.api().schedule().enqueue(new Callback<ApiModels.WeeklySchedule>() {
            @Override
            public void onResponse(@NonNull Call<ApiModels.WeeklySchedule> call, @NonNull Response<ApiModels.WeeklySchedule> resp) {
                if (resp.isSuccessful() && resp.body() != null) {
                    activePlanId = resp.body().activePlanId;
                    if (resp.body().today != null && "WORKOUT".equals(resp.body().today.status)) {
                        todayDayId = resp.body().today.workoutDayId;
                        todayTitle = resp.body().today.workoutDayName;
                        tvTodayWorkout.setText(todayTitle + " (" + resp.body().today.exerciseCount + " exercises)");
                    } else if (resp.body().today != null && "REST".equals(resp.body().today.status)) {
                        tvTodayWorkout.setText("Planned Rest Day");
                    } else {
                        tvTodayWorkout.setText("No workout scheduled today");
                    }
                }
            }

            @Override
            public void onFailure(@NonNull Call<ApiModels.WeeklySchedule> call, @NonNull Throwable t) {
                tvTodayWorkout.setText("Schedule unavailable");
            }
        });

        ApiClient.api().analyticsOverview("30D").enqueue(new Callback<ApiModels.AnalyticsOverview>() {
            @Override
            public void onResponse(@NonNull Call<ApiModels.AnalyticsOverview> call, @NonNull Response<ApiModels.AnalyticsOverview> resp) {
                if (resp.isSuccessful() && resp.body() != null) {
                    ApiModels.AnalyticsOverview o = resp.body();
                    tvAnalytics.setText(o.completedWorkouts + " workouts • "
                            + Math.round(o.totalVolumeKg) + " kg volume • "
                            + o.personalRecordCount + " PRs • "
                            + o.currentDailyStreak + "d streak");
                }
            }

            @Override
            public void onFailure(@NonNull Call<ApiModels.AnalyticsOverview> call, @NonNull Throwable t) {
                tvAnalytics.setText("Analytics unavailable");
            }
        });

        ApiClient.api().dailyNutrition(null).enqueue(new Callback<ApiModels.DailyNutrition>() {
            @Override
            public void onResponse(@NonNull Call<ApiModels.DailyNutrition> call, @NonNull Response<ApiModels.DailyNutrition> resp) {
                if (resp.isSuccessful() && resp.body() != null) {
                    ApiModels.DailyNutrition n = resp.body();
                    tvNutrition.setText(Math.round(n.totals.caloriesKcal) + " / " + n.targets.dailyCalorieTarget
                            + " kcal • Protein " + Math.round(n.totals.proteinG) + "g / " + n.targets.proteinTargetG
                            + "g • Water " + n.waterMl + " ml");
                }
            }

            @Override
            public void onFailure(@NonNull Call<ApiModels.DailyNutrition> call, @NonNull Throwable t) {
                tvNutrition.setText("Nutrition unavailable");
            }
        });

        ApiClient.api().aiStatus().enqueue(new Callback<ApiModels.AiStatus>() {
            @Override
            public void onResponse(@NonNull Call<ApiModels.AiStatus> call, @NonNull Response<ApiModels.AiStatus> resp) {
                if (resp.isSuccessful() && resp.body() != null) {
                    ApiModels.AiStatus s = resp.body();
                    tvAiStatus.setText(s.configured
                            ? "Active via " + s.provider + " (" + s.model + ")"
                            : "Not configured on backend (" + s.provider + "). " + s.message);
                }
            }

            @Override
            public void onFailure(@NonNull Call<ApiModels.AiStatus> call, @NonNull Throwable t) {
                tvAiStatus.setText("AI status unavailable");
            }
        });
    }

    private void startOrResumeWorkout() {
        ApiClient.api().startSession(new ApiModels.StartSessionRequest(
                UUID.randomUUID().toString(), activePlanId, todayDayId, todayTitle
        )).enqueue(new Callback<ApiModels.WorkoutSessionDetail>() {
            @Override
            public void onResponse(@NonNull Call<ApiModels.WorkoutSessionDetail> call, @NonNull Response<ApiModels.WorkoutSessionDetail> resp) {
                if (resp.isSuccessful() && resp.body() != null) {
                    Intent intent = new Intent(MainActivity.this, ActiveWorkoutActivity.class);
                    intent.putExtra("session_id", resp.body().id);
                    intent.putExtra("session_title", resp.body().title);
                    startActivity(intent);
                } else {
                    Toast.makeText(MainActivity.this, "Session already active or unavailable (" + resp.code() + ")", Toast.LENGTH_SHORT).show();
                }
            }

            @Override
            public void onFailure(@NonNull Call<ApiModels.WorkoutSessionDetail> call, @NonNull Throwable t) {
                Toast.makeText(MainActivity.this, "Network error starting workout", Toast.LENGTH_SHORT).show();
            }
        });
    }

    private void logout() {
        ApiClient.api().logout().enqueue(new Callback<Void>() {
            @Override
            public void onResponse(@NonNull Call<Void> call, @NonNull Response<Void> response) {
                tokenStore.clearAll();
                startActivity(new Intent(MainActivity.this, LoginActivity.class));
                finish();
            }

            @Override
            public void onFailure(@NonNull Call<Void> call, @NonNull Throwable t) {
                tokenStore.clearAll();
                startActivity(new Intent(MainActivity.this, LoginActivity.class));
                finish();
            }
        });
    }
}
