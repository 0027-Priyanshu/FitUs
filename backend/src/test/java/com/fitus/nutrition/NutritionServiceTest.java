package com.fitus.nutrition;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.fitus.common.ApiException;
import com.fitus.goal.FitnessGoalRepository;
import com.fitus.nutrition.NutritionDtos.LogMealEntryRequest;
import com.fitus.nutrition.NutritionDtos.UpdateMealEntryRequest;
import com.fitus.profile.UserProfileRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

class NutritionServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-25T12:00:00Z");
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 25);

    private UUID userId;
    private FoodRepository foodRepo;
    private FoodServingRepository servingRepo;
    private MealEntryRepository mealRepo;
    private WaterLogRepository waterRepo;
    private FitnessGoalRepository goalRepo;
    private UserProfileRepository profileRepo;
    private NutritionService service;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        Jwt jwt = Jwt.withTokenValue("test").header("alg", "HS256").subject(userId.toString()).build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt));

        foodRepo = mock(FoodRepository.class);
        servingRepo = mock(FoodServingRepository.class);
        mealRepo = mock(MealEntryRepository.class);
        waterRepo = mock(WaterLogRepository.class);
        goalRepo = mock(FitnessGoalRepository.class);
        profileRepo = mock(UserProfileRepository.class);
        service = new NutritionService(foodRepo, servingRepo, mealRepo, waterRepo, goalRepo, profileRepo, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void logMealEntry_calculatesExactBigDecimalSnapshotFromPer100g() {
        UUID foodId = UUID.randomUUID();
        Food rice = new Food(foodId, "White Rice", "GRAINS", "PREPARED", true, "INDIAN",
                BigDecimal.valueOf(350), BigDecimal.valueOf(7), BigDecimal.valueOf(78),
                BigDecimal.valueOf(1), BigDecimal.valueOf(2), BigDecimal.ZERO, userId, NOW);
        when(foodRepo.findVisibleById(foodId, userId)).thenReturn(Optional.of(rice));
        when(servingRepo.findByFoodIdOrderByIsDefaultDescGramsAsc(foodId)).thenReturn(List.of());
        when(profileRepo.findById(userId)).thenReturn(Optional.empty());
        when(mealRepo.save(any(MealEntry.class))).thenAnswer(i -> i.getArgument(0));

        // 50g of 350 kcal/100g = exact 175.00 kcal
        var res = service.logMealEntry(new LogMealEntryRequest(
                foodId, TODAY, "LUNCH", null, null, BigDecimal.ONE, BigDecimal.valueOf(50), null));

        assertThat(res.caloriesKcal()).isEqualByComparingTo("175.00");
        assertThat(res.proteinG()).isEqualByComparingTo("3.50");
        assertThat(res.carbsG()).isEqualByComparingTo("39.00");
        assertThat(res.foodNameSnapshot()).isEqualTo("White Rice");
    }

    @Test
    void updateMealEntry_scalesFromSnapshotProportionally() {
        UUID entryId = UUID.randomUUID();
        MealEntry existing = new MealEntry(entryId, userId, UUID.randomUUID(), TODAY, "LUNCH", null,
                "Dal", "1 katori", BigDecimal.ONE, BigDecimal.valueOf(100),
                BigDecimal.valueOf(120), BigDecimal.valueOf(8), BigDecimal.valueOf(20),
                BigDecimal.valueOf(1), BigDecimal.valueOf(4), BigDecimal.ZERO, null, NOW);
        when(mealRepo.findByIdAndUserId(entryId, userId)).thenReturn(Optional.of(existing));
        when(mealRepo.save(any(MealEntry.class))).thenAnswer(i -> i.getArgument(0));

        var updated = service.updateMealEntry(entryId, new UpdateMealEntryRequest(BigDecimal.valueOf(2), null, null));
        assertThat(updated.grams()).isEqualByComparingTo("200.00");
        assertThat(updated.caloriesKcal()).isEqualByComparingTo("240.00");
        assertThat(updated.proteinG()).isEqualByComparingTo("16.00");
    }

    @Test
    void archiveCustomFood_blocksSystemFoodWith403() {
        UUID sysFoodId = UUID.randomUUID();
        Food sysFood = mock(Food.class);
        when(sysFood.isSystem()).thenReturn(true);
        when(foodRepo.findVisibleById(sysFoodId, userId)).thenReturn(Optional.of(sysFood));

        assertThatThrownBy(() -> service.archiveCustomFood(sysFoodId))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void deleteMealEntry_rejectsCrossUserWith404() {
        UUID foreignId = UUID.randomUUID();
        when(mealRepo.findByIdAndUserId(foreignId, userId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.deleteMealEntry(foreignId))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void computeProgress_clampsRemainingToZeroWhenExceeded() {
        var prog = NutritionService.computeProgress(2000, BigDecimal.valueOf(2300));
        assertThat(prog.remaining()).isEqualByComparingTo("0.00");
        assertThat(prog.exceeded()).isTrue();
        assertThat(prog.completionPct()).isEqualByComparingTo("115.0");
    }
}
