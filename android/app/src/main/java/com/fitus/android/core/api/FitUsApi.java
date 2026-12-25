package com.fitus.android.core.api;

import com.fitus.android.core.api.ApiModels.*;
import java.util.List;
import retrofit2.Call;
import retrofit2.http.Body;
import retrofit2.http.DELETE;
import retrofit2.http.GET;
import retrofit2.http.POST;
import retrofit2.http.PUT;
import retrofit2.http.Path;
import retrofit2.http.Query;

public interface FitUsApi {

    // Auth
    @POST("auth/register")
    Call<Void> register(@Body RegisterRequest body);

    @POST("auth/login")
    Call<TokenResponse> login(@Body LoginRequest body);

    @POST("auth/refresh")
    Call<TokenResponse> refresh();

    @POST("auth/logout")
    Call<Void> logout();

    // User & Profile
    @GET("users/me")
    Call<CurrentUser> me();

    @GET("profiles/me")
    Call<Profile> profile();

    // Workouts & Sessions
    @GET("workouts/schedule")
    Call<WeeklySchedule> schedule();

    @POST("workout-sessions")
    Call<WorkoutSessionDetail> startSession(@Body StartSessionRequest body);

    @GET("workout-sessions/active")
    Call<WorkoutSessionDetail> activeSession();

    @GET("workout-sessions/{id}")
    Call<WorkoutSessionDetail> getSession(@Path("id") String sessionId);

    @POST("workout-sessions/{id}/pause")
    Call<WorkoutSessionDetail> pauseSession(@Path("id") String sessionId);

    @POST("workout-sessions/{id}/resume")
    Call<WorkoutSessionDetail> resumeSession(@Path("id") String sessionId);

    @POST("workout-sessions/{id}/abandon")
    Call<Void> abandonSession(@Path("id") String sessionId);

    @PUT("workout-sessions/{id}/sets/{setId}")
    Call<WorkoutSet> upsertSet(@Path("id") String sessionId, @Path("setId") String setId, @Body UpsertSetRequest body);

    @POST("workout-sessions/{id}/complete")
    Call<WorkoutSessionDetail> completeSession(@Path("id") String sessionId, @Body CompleteSessionRequest body);

    // Analytics, Gamification, Nutrition
    @GET("analytics/overview")
    Call<AnalyticsOverview> analyticsOverview(@Query("period") String period);

    @GET("gamification/summary")
    Call<GamificationSummary> gamificationSummary();

    @GET("gamification/achievements")
    Call<List<AchievementItem>> achievements();

    @GET("nutrition/daily")
    Call<DailyNutrition> dailyNutrition(@Query("date") String date);

    // AI Assistant (always routes through FitUs backend — never Ollama directly)
    @GET("ai/status")
    Call<AiStatus> aiStatus();

    @GET("ai/conversations")
    Call<PageResponse<AiConversationSummary>> aiConversations();

    @POST("ai/conversations")
    Call<AiConversationSummary> createConversation();

    @GET("ai/conversations/{id}")
    Call<AiConversationDetail> getConversation(@Path("id") String id);

    @DELETE("ai/conversations/{id}")
    Call<Void> deleteConversation(@Path("id") String id);

    @POST("ai/conversations/{id}/messages")
    Call<AiSendMessageResponse> sendAiMessage(@Path("id") String id, @Body AiSendMessageRequest body);
}
