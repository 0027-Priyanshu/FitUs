package com.fitus.nutrition;

import com.fitus.analytics.DateRangeResolver;
import com.fitus.analytics.DateRangeResolver.ResolvedRange;
import com.fitus.common.ApiException;
import com.fitus.common.PageResponse;
import com.fitus.goal.FitnessGoal;
import com.fitus.goal.FitnessGoalRepository;
import com.fitus.nutrition.NutritionDtos.DailyNutritionResponse;
import com.fitus.nutrition.NutritionDtos.FoodResponse;
import com.fitus.nutrition.NutritionDtos.FoodServingResponse;
import com.fitus.nutrition.NutritionDtos.LogMealEntryRequest;
import com.fitus.nutrition.NutritionDtos.MealEntryResponse;
import com.fitus.nutrition.NutritionDtos.NutrientProgress;
import com.fitus.nutrition.NutritionDtos.NutritionHistoryDayPoint;
import com.fitus.nutrition.NutritionDtos.NutritionHistoryResponse;
import com.fitus.nutrition.NutritionDtos.NutritionTargetsResponse;
import com.fitus.nutrition.NutritionDtos.NutritionTotals;
import com.fitus.nutrition.NutritionDtos.UpdateMealEntryRequest;
import com.fitus.nutrition.NutritionDtos.UpdateNutritionTargetsRequest;
import com.fitus.nutrition.NutritionDtos.UpdateWaterRequest;
import com.fitus.nutrition.NutritionDtos.UpsertFoodRequest;
import com.fitus.profile.UserProfileRepository;
import com.fitus.security.CurrentUser;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NutritionService {

    private static final int DEFAULT_CALORIES = 2200;
    private static final int DEFAULT_PROTEIN = 120;
    private static final int DEFAULT_CARBS = 260;
    private static final int DEFAULT_FAT = 70;
    private static final int DEFAULT_WATER_ML = 2500;
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private final FoodRepository foodRepository;
    private final FoodServingRepository servingRepository;
    private final MealEntryRepository mealEntryRepository;
    private final WaterLogRepository waterLogRepository;
    private final FitnessGoalRepository goalRepository;
    private final UserProfileRepository profileRepository;
    private final Clock clock;

    public NutritionService(
            FoodRepository foodRepository,
            FoodServingRepository servingRepository,
            MealEntryRepository mealEntryRepository,
            WaterLogRepository waterLogRepository,
            FitnessGoalRepository goalRepository,
            UserProfileRepository profileRepository,
            Clock clock
    ) {
        this.foodRepository = foodRepository;
        this.servingRepository = servingRepository;
        this.mealEntryRepository = mealEntryRepository;
        this.waterLogRepository = waterLogRepository;
        this.goalRepository = goalRepository;
        this.profileRepository = profileRepository;
        this.clock = clock;
    }

    // ---- 7.2 Food Catalogue & Custom Foods ----

    @Transactional(readOnly = true)
    public PageResponse<FoodResponse> searchFoods(String query, String category, boolean vegOnly, int page, int size) {
        UUID userId = CurrentUser.requireUserId();
        String safeQ = query == null ? "" : query.trim();
        String safeCat = category == null || "ALL".equalsIgnoreCase(category) ? "" : category.trim().toUpperCase(Locale.ROOT);
        int safePage = Math.max(0, page);
        int safeSize = Math.min(50, Math.max(1, size));

        Page<Food> result = foodRepository.searchVisible(userId, safeQ, safeCat, vegOnly, PageRequest.of(safePage, safeSize));
        List<UUID> foodIds = result.getContent().stream().map(Food::getId).toList();
        Map<UUID, List<FoodServingResponse>> servingsByFood = new HashMap<>();
        if (!foodIds.isEmpty()) {
            for (FoodServing s : servingRepository.findByFoodIdInOrderByIsDefaultDescGramsAsc(foodIds)) {
                servingsByFood.computeIfAbsent(s.getFoodId(), k -> new ArrayList<>())
                        .add(new FoodServingResponse(s.getId(), s.getLabel(), s.getGrams(), s.isDefault()));
            }
        }

        List<FoodResponse> items = result.getContent().stream()
                .map(f -> toFoodResponse(f, servingsByFood.getOrDefault(f.getId(), List.of())))
                .toList();
        return new PageResponse<>(items, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public FoodResponse getFood(UUID foodId) {
        UUID userId = CurrentUser.requireUserId();
        Food food = foodRepository.findVisibleById(foodId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Food Not Found",
                        "Food item could not be found.", "food-not-found"));
        List<FoodServingResponse> servings = servingRepository.findByFoodIdOrderByIsDefaultDescGramsAsc(food.getId())
                .stream()
                .map(s -> new FoodServingResponse(s.getId(), s.getLabel(), s.getGrams(), s.isDefault()))
                .toList();
        return toFoodResponse(food, servings);
    }

    @Transactional
    public FoodResponse createCustomFood(UpsertFoodRequest req) {
        UUID userId = CurrentUser.requireUserId();
        Instant now = clock.instant();
        UUID foodId = UUID.randomUUID();
        Food food = foodRepository.save(new Food(
                foodId,
                req.name().trim(),
                req.category().trim().toUpperCase(Locale.ROOT),
                req.foodState() != null ? req.foodState() : "PREPARED",
                req.isVegetarian() == null || req.isVegetarian(),
                req.region() != null ? req.region() : "INDIAN",
                scale(req.caloriesPer100g()),
                scale(req.proteinPer100g()),
                scale(req.carbsPer100g()),
                scale(req.fatPer100g()),
                scaleOrZero(req.fibrePer100g()),
                scaleOrZero(req.sugarPer100g()),
                userId,
                now
        ));
        String label = (req.servingLabel() != null && !req.servingLabel().isBlank()) ? req.servingLabel().trim() : "100g";
        BigDecimal grams = req.servingGrams() != null ? scale(req.servingGrams()) : HUNDRED;
        FoodServing serving = servingRepository.save(new FoodServing(UUID.randomUUID(), foodId, label, grams, true));
        return toFoodResponse(food, List.of(new FoodServingResponse(serving.getId(), serving.getLabel(), serving.getGrams(), true)));
    }

    @Transactional
    public FoodResponse updateCustomFood(UUID foodId, UpsertFoodRequest req) {
        UUID userId = CurrentUser.requireUserId();
        Food food = findEditableCustomFood(foodId, userId);
        food.updateCustom(
                req.name().trim(),
                req.category().trim().toUpperCase(Locale.ROOT),
                req.foodState() != null ? req.foodState() : food.getFoodState(),
                req.isVegetarian() == null ? food.isVegetarian() : req.isVegetarian(),
                req.region() != null ? req.region() : food.getRegion(),
                scale(req.caloriesPer100g()),
                scale(req.proteinPer100g()),
                scale(req.carbsPer100g()),
                scale(req.fatPer100g()),
                scaleOrZero(req.fibrePer100g()),
                scaleOrZero(req.sugarPer100g()),
                clock.instant()
        );
        foodRepository.save(food);
        List<FoodServingResponse> servings = servingRepository.findByFoodIdOrderByIsDefaultDescGramsAsc(food.getId())
                .stream()
                .map(s -> new FoodServingResponse(s.getId(), s.getLabel(), s.getGrams(), s.isDefault()))
                .toList();
        return toFoodResponse(food, servings);
    }

    @Transactional
    public void archiveCustomFood(UUID foodId) {
        UUID userId = CurrentUser.requireUserId();
        Food food = findEditableCustomFood(foodId, userId);
        food.archive(clock.instant());
        foodRepository.save(food);
    }

    // ---- 7.3 Daily Meal Logging & Water ----

    @Transactional(readOnly = true)
    public DailyNutritionResponse getDailyNutrition(LocalDate dateParam) {
        UUID userId = CurrentUser.requireUserId();
        LocalDate date = dateParam != null ? dateParam : resolveUserToday(userId);
        List<MealEntry> entries = mealEntryRepository.findByUserIdAndLocalDateOrderByMealTypeAscCreatedAtAsc(userId, date);
        NutritionTotals totals = sumTotals(entries);
        NutritionTargetsResponse targets = getTargetsForUser(userId);
        int waterMl = waterLogRepository.findByUserIdAndLocalDate(userId, date).map(WaterLog::getAmountMl).orElse(0);

        return new DailyNutritionResponse(
                date,
                totals,
                targets,
                computeProgress(targets.dailyCalorieTarget(), totals.caloriesKcal()),
                computeProgress(targets.proteinTargetG(), totals.proteinG()),
                computeProgress(targets.carbsTargetG(), totals.carbsG()),
                computeProgress(targets.fatTargetG(), totals.fatG()),
                waterMl,
                entries.stream().map(this::toMealResponse).toList()
        );
    }

    @Transactional
    public MealEntryResponse logMealEntry(LogMealEntryRequest req) {
        UUID userId = CurrentUser.requireUserId();
        Food food = foodRepository.findVisibleById(req.foodId(), userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Food Not Found",
                        "Food item could not be found.", "food-not-found"));

        BigDecimal quantity = scale(req.quantity());
        BigDecimal grams;
        String servingLabel;

        if (req.overrideGrams() != null) {
            grams = scale(req.overrideGrams());
            servingLabel = grams.stripTrailingZeros().toPlainString() + "g";
        } else {
            FoodServing serving = resolveServing(food.getId(), req.servingId());
            BigDecimal baseGrams = serving != null ? serving.getGrams() : HUNDRED;
            servingLabel = serving != null ? serving.getLabel() : "100g";
            grams = baseGrams.multiply(quantity).setScale(2, RoundingMode.HALF_UP);
        }

        BigDecimal factor = grams.divide(HUNDRED, 6, RoundingMode.HALF_UP);
        LocalDate date = req.localDate() != null ? req.localDate() : resolveUserToday(userId);
        Instant now = clock.instant();

        MealEntry entry = mealEntryRepository.save(new MealEntry(
                UUID.randomUUID(),
                userId,
                food.getId(),
                date,
                req.mealType(),
                req.customMealLabel() != null ? req.customMealLabel().trim() : null,
                food.getName(),
                servingLabel,
                quantity,
                grams,
                food.getCaloriesPer100g().multiply(factor).setScale(2, RoundingMode.HALF_UP),
                food.getProteinPer100g().multiply(factor).setScale(2, RoundingMode.HALF_UP),
                food.getCarbsPer100g().multiply(factor).setScale(2, RoundingMode.HALF_UP),
                food.getFatPer100g().multiply(factor).setScale(2, RoundingMode.HALF_UP),
                food.getFibrePer100g().multiply(factor).setScale(2, RoundingMode.HALF_UP),
                food.getSugarPer100g().multiply(factor).setScale(2, RoundingMode.HALF_UP),
                req.notes() != null ? req.notes().trim() : null,
                now
        ));
        return toMealResponse(entry);
    }

    @Transactional
    public MealEntryResponse updateMealEntry(UUID entryId, UpdateMealEntryRequest req) {
        UUID userId = CurrentUser.requireUserId();
        MealEntry entry = mealEntryRepository.findByIdAndUserId(entryId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Meal Entry Not Found",
                        "Meal entry could not be found.", "meal-entry-not-found"));

        BigDecimal newQty = scale(req.quantity());
        BigDecimal newGrams = req.grams() != null
                ? scale(req.grams())
                : entry.getGrams().divide(entry.getQuantity(), 6, RoundingMode.HALF_UP)
                        .multiply(newQty).setScale(2, RoundingMode.HALF_UP);
        // Scale proportionally from immutable snapshot (never altered by catalogue edits!)
        BigDecimal ratio = newGrams.divide(entry.getGrams(), 6, RoundingMode.HALF_UP);

        entry.updateQuantityAndSnapshot(
                newQty,
                newGrams,
                entry.getCaloriesKcal().multiply(ratio).setScale(2, RoundingMode.HALF_UP),
                entry.getProteinG().multiply(ratio).setScale(2, RoundingMode.HALF_UP),
                entry.getCarbsG().multiply(ratio).setScale(2, RoundingMode.HALF_UP),
                entry.getFatG().multiply(ratio).setScale(2, RoundingMode.HALF_UP),
                entry.getFibreG().multiply(ratio).setScale(2, RoundingMode.HALF_UP),
                entry.getSugarG().multiply(ratio).setScale(2, RoundingMode.HALF_UP),
                req.notes() != null ? req.notes().trim() : entry.getNotes(),
                clock.instant()
        );
        return toMealResponse(mealEntryRepository.save(entry));
    }

    @Transactional
    public void deleteMealEntry(UUID entryId) {
        UUID userId = CurrentUser.requireUserId();
        MealEntry entry = mealEntryRepository.findByIdAndUserId(entryId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Meal Entry Not Found",
                        "Meal entry could not be found.", "meal-entry-not-found"));
        mealEntryRepository.delete(entry);
    }

    @Transactional
    public int updateWater(UpdateWaterRequest req) {
        UUID userId = CurrentUser.requireUserId();
        LocalDate date = req.localDate() != null ? req.localDate() : resolveUserToday(userId);
        Instant now = clock.instant();
        WaterLog log = waterLogRepository.findByUserIdAndLocalDate(userId, date)
                .orElseGet(() -> new WaterLog(UUID.randomUUID(), userId, date, 0, now));
        log.setAmountMl(req.amountMl(), now);
        waterLogRepository.save(log);
        return log.getAmountMl();
    }

    // ---- 7.4 Nutrition Targets (reuses fitness_goals) ----

    @Transactional(readOnly = true)
    public NutritionTargetsResponse getTargets() {
        return getTargetsForUser(CurrentUser.requireUserId());
    }

    @Transactional
    public NutritionTargetsResponse updateTargets(UpdateNutritionTargetsRequest req) {
        UUID userId = CurrentUser.requireUserId();
        Instant now = clock.instant();
        FitnessGoal goal = goalRepository.findByUserIdAndIsActiveTrue(userId)
                .orElseGet(() -> new FitnessGoal(
                        UUID.randomUUID(), userId, "GENERAL_FITNESS", "Daily Nutrition Goal",
                        null, null, null, null, null,
                        req.dailyCalorieTarget(), req.proteinTargetG(), req.carbsTargetG(),
                        req.fatTargetG(), req.waterTargetMl(), now
                ));
        goal.update(
                null, null, null, null, null, null, null,
                req.dailyCalorieTarget(), req.proteinTargetG(), req.carbsTargetG(),
                req.fatTargetG(), req.waterTargetMl(), null, null, now
        );
        goalRepository.save(goal);
        return new NutritionTargetsResponse(
                req.dailyCalorieTarget(), req.proteinTargetG(), req.carbsTargetG(),
                req.fatTargetG(), req.waterTargetMl());
    }

    // ---- 7.5 Nutrition History & Analytics ----

    @Transactional(readOnly = true)
    public NutritionHistoryResponse getHistory(String periodParam, LocalDate fromParam, LocalDate toParam) {
        UUID userId = CurrentUser.requireUserId();
        String tz = profileRepository.findById(userId).map(p -> p.getTimezone()).orElse("UTC");
        ResolvedRange range = DateRangeResolver.resolve(periodParam, fromParam, toParam, tz, clock);
        LocalDate safeFrom = range.from() != null ? range.from() : LocalDate.of(1970, 1, 1);

        List<MealEntry> rows = mealEntryRepository.findByUserIdInRange(userId, safeFrom, range.to());
        Map<LocalDate, List<MealEntry>> byDate = new LinkedHashMap<>();
        for (MealEntry e : rows) {
            byDate.computeIfAbsent(e.getLocalDate(), k -> new ArrayList<>()).add(e);
        }

        List<NutritionHistoryDayPoint> days = new ArrayList<>();
        BigDecimal sumCal = BigDecimal.ZERO, sumPro = BigDecimal.ZERO, sumCarb = BigDecimal.ZERO, sumFat = BigDecimal.ZERO;
        for (Map.Entry<LocalDate, List<MealEntry>> entry : byDate.entrySet()) {
            NutritionTotals t = sumTotals(entry.getValue());
            days.add(new NutritionHistoryDayPoint(
                    entry.getKey(), t.caloriesKcal(), t.proteinG(), t.carbsG(), t.fatG(), t.fibreG(), entry.getValue().size()));
            sumCal = sumCal.add(t.caloriesKcal());
            sumPro = sumPro.add(t.proteinG());
            sumCarb = sumCarb.add(t.carbsG());
            sumFat = sumFat.add(t.fatG());
        }

        int loggedDays = days.size();
        BigDecimal avgCal = loggedDays > 0 ? sumCal.divide(BigDecimal.valueOf(loggedDays), 1, RoundingMode.HALF_UP) : BigDecimal.ZERO;
        BigDecimal avgPro = loggedDays > 0 ? sumPro.divide(BigDecimal.valueOf(loggedDays), 1, RoundingMode.HALF_UP) : BigDecimal.ZERO;
        BigDecimal avgCarb = loggedDays > 0 ? sumCarb.divide(BigDecimal.valueOf(loggedDays), 1, RoundingMode.HALF_UP) : BigDecimal.ZERO;
        BigDecimal avgFat = loggedDays > 0 ? sumFat.divide(BigDecimal.valueOf(loggedDays), 1, RoundingMode.HALF_UP) : BigDecimal.ZERO;

        return new NutritionHistoryResponse(
                range.period(), range.from(), range.to(), loggedDays,
                avgCal, avgPro, avgCarb, avgFat, getTargetsForUser(userId), days
        );
    }

    // ---- Helpers ----

    private Food findEditableCustomFood(UUID foodId, UUID userId) {
        Food food = foodRepository.findVisibleById(foodId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Food Not Found",
                        "Food item could not be found.", "food-not-found"));
        if (food.isSystem()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "System Food Immutable",
                    "System catalogue foods cannot be modified or archived.", "system-food-immutable");
        }
        return food;
    }

    private FoodServing resolveServing(UUID foodId, UUID servingId) {
        List<FoodServing> list = servingRepository.findByFoodIdOrderByIsDefaultDescGramsAsc(foodId);
        if (list.isEmpty()) return null;
        if (servingId != null) {
            return list.stream().filter(s -> s.getId().equals(servingId)).findFirst().orElse(list.get(0));
        }
        return list.get(0);
    }

    private NutritionTargetsResponse getTargetsForUser(UUID userId) {
        return goalRepository.findByUserIdAndIsActiveTrue(userId)
                .map(g -> new NutritionTargetsResponse(
                        g.getDailyCalorieTarget() != null ? g.getDailyCalorieTarget() : DEFAULT_CALORIES,
                        g.getProteinTargetG() != null ? g.getProteinTargetG() : DEFAULT_PROTEIN,
                        g.getCarbsTargetG() != null ? g.getCarbsTargetG() : DEFAULT_CARBS,
                        g.getFatTargetG() != null ? g.getFatTargetG() : DEFAULT_FAT,
                        g.getWaterTargetMl() != null ? g.getWaterTargetMl() : DEFAULT_WATER_ML
                ))
                .orElse(new NutritionTargetsResponse(DEFAULT_CALORIES, DEFAULT_PROTEIN, DEFAULT_CARBS, DEFAULT_FAT, DEFAULT_WATER_ML));
    }

    public static NutritionTotals sumTotals(List<MealEntry> entries) {
        BigDecimal cal = BigDecimal.ZERO, pro = BigDecimal.ZERO, carb = BigDecimal.ZERO;
        BigDecimal fat = BigDecimal.ZERO, fib = BigDecimal.ZERO, sug = BigDecimal.ZERO;
        for (MealEntry e : entries) {
            cal = cal.add(e.getCaloriesKcal());
            pro = pro.add(e.getProteinG());
            carb = carb.add(e.getCarbsG());
            fat = fat.add(e.getFatG());
            fib = fib.add(e.getFibreG());
            sug = sug.add(e.getSugarG());
        }
        return new NutritionTotals(scale(cal), scale(pro), scale(carb), scale(fat), scale(fib), scale(sug));
    }

    public static NutrientProgress computeProgress(int target, BigDecimal consumed) {
        BigDecimal safeTarget = BigDecimal.valueOf(Math.max(1, target));
        BigDecimal remaining = safeTarget.subtract(consumed).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        BigDecimal pct = consumed.divide(safeTarget, 4, RoundingMode.HALF_UP)
                .multiply(HUNDRED).setScale(1, RoundingMode.HALF_UP);
        return new NutrientProgress(target, scale(consumed), remaining, pct, consumed.compareTo(safeTarget) > 0);
    }

    private LocalDate resolveUserToday(UUID userId) {
        ZoneId zone = profileRepository.findById(userId)
                .map(p -> DateRangeResolver.resolveZone(p.getTimezone()))
                .orElse(ZoneId.of("UTC"));
        return LocalDate.now(clock.withZone(zone));
    }

    private FoodResponse toFoodResponse(Food f, List<FoodServingResponse> servings) {
        return new FoodResponse(
                f.getId(), f.getSlug(), f.getName(), f.getCategory(), f.getFoodState(),
                f.isVegetarian(), f.getRegion(), f.getCaloriesPer100g(), f.getProteinPer100g(),
                f.getCarbsPer100g(), f.getFatPer100g(), f.getFibrePer100g(), f.getSugarPer100g(),
                f.getSource(), f.getSourceNote(), f.isSystem(), servings
        );
    }

    private MealEntryResponse toMealResponse(MealEntry m) {
        return new MealEntryResponse(
                m.getId(), m.getFoodId(), m.getLocalDate(), m.getMealType(), m.getCustomMealLabel(),
                m.getFoodNameSnapshot(), m.getServingLabelSnapshot(), m.getQuantity(), m.getGrams(),
                m.getCaloriesKcal(), m.getProteinG(), m.getCarbsG(), m.getFatG(),
                m.getFibreG(), m.getSugarG(), m.getNotes(), m.getCreatedAt()
        );
    }

    private static BigDecimal scale(BigDecimal val) {
        return val.setScale(2, RoundingMode.HALF_UP);
    }

    private static BigDecimal scaleOrZero(BigDecimal val) {
        return val == null ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP) : scale(val);
    }
}
