import { useMemo, useState } from 'react'
import { Droplets, Minus, Plus, Search, Trash2, Utensils } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ProgressRing } from '@/components/common/ProgressRing'
import { useFitUsStore } from '@/store/useFitUsStore'
import { MEAL_HISTORY_SUMMARIES, MOCK_FOOD_ITEMS } from '@/data/nutrition'
import { cn, formatNumber } from '@/lib/utils'
import type { FoodItem, MealType } from '@/types'

const MEAL_SLOTS: Array<{ type: MealType; label: string }> = [
  { type: 'BREAKFAST', label: 'Breakfast' },
  { type: 'LUNCH', label: 'Lunch' },
  { type: 'DINNER', label: 'Dinner' },
  { type: 'SNACK', label: 'Snacks' },
]

export function NutritionPage() {
  const profile = useFitUsStore((s) => s.profile)
  const mealEntries = useFitUsStore((s) => s.mealEntries)
  const addMealEntry = useFitUsStore((s) => s.addMealEntry)
  const removeMealEntry = useFitUsStore((s) => s.removeMealEntry)
  const waterMl = useFitUsStore((s) => s.waterMl)
  const adjustWater = useFitUsStore((s) => s.adjustWater)
  const pushToast = useFitUsStore((s) => s.pushToast)

  const [addModalSlot, setAddModalSlot] = useState<MealType | null>(null)
  const [foodSearch, setFoodSearch] = useState('')
  const [vegOnly, setVegOnly] = useState(false)
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null)
  const [servings, setServings] = useState(1)

  const totals = useMemo(
    () =>
      mealEntries.reduce(
        (acc, e) => ({
          calories: acc.calories + e.calories,
          protein: acc.protein + e.protein,
          carbs: acc.carbs + e.carbs,
          fat: acc.fat + e.fat,
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0 },
      ),
    [mealEntries],
  )

  const filteredFoods = useMemo(
    () =>
      MOCK_FOOD_ITEMS.filter((f) => {
        if (vegOnly && !f.isVegetarian) return false
        return f.name.toLowerCase().includes(foodSearch.toLowerCase())
      }),
    [foodSearch, vegOnly],
  )

  const handleAddFood = () => {
    if (!addModalSlot || !selectedFood) return
    const grams = Math.round(selectedFood.servingGrams * servings)
    const factor = grams / 100
    addMealEntry({
      id: `me-${Date.now()}`,
      mealType: addModalSlot,
      foodId: selectedFood.id,
      foodName: selectedFood.name,
      servings,
      grams,
      calories: Math.round(selectedFood.caloriesPer100g * factor),
      protein: Math.round(selectedFood.proteinPer100g * factor),
      carbs: Math.round(selectedFood.carbsPer100g * factor),
      fat: Math.round(selectedFood.fatPer100g * factor),
      loggedTime: 'Just now',
    })
    pushToast({
      title: `Added ${selectedFood.name}`,
      description: 'Local demo entry only — persists in Phase 7.',
      variant: 'lime',
    })
    setSelectedFood(null)
    setServings(1)
    setAddModalSlot(null)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nutrition & Hydration"
        subtitle="Track daily calories, macros, and water with illustrative Indian & vegetarian food examples."
        showSampleTag
        actions={
          <Button variant="lime" onClick={() => setAddModalSlot('DINNER')}>
            <Plus className="h-4 w-4" />
            Log Food
          </Button>
        }
      />

      {/* Daily Overview + Hydration */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-8 p-5 sm:p-6">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <ProgressRing
              value={totals.calories}
              max={profile.dailyCalorieTarget}
              size={140}
              strokeWidth={11}
              color="var(--accent-lime)"
              ariaLabel="Daily calories progress"
            >
              <span className="text-2xl font-extrabold tabular-nums">
                {formatNumber(Math.round(totals.calories))}
              </span>
              <span className="text-[11px] text-muted">
                of {formatNumber(profile.dailyCalorieTarget)} kcal
              </span>
            </ProgressRing>

            <div className="flex-1 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-base font-bold">Daily Macro Breakdown</h2>
                <span className="text-xs font-semibold text-emerald-accent tabular-nums">
                  {Math.max(0, profile.dailyCalorieTarget - Math.round(totals.calories))} kcal remaining
                </span>
              </div>

              {[
                { label: 'Protein', val: totals.protein, target: profile.proteinTargetG, color: 'bg-lime' },
                { label: 'Carbs', val: totals.carbs, target: profile.carbsTargetG, color: 'bg-purple' },
                { label: 'Fat', val: totals.fat, target: profile.fatTargetG, color: 'bg-amber-accent' },
              ].map((m) => (
                <div key={m.label} className="space-y-1">
                  <div className="flex justify-between text-xs tabular-nums">
                    <span className="font-medium text-secondary">{m.label}</span>
                    <span className="font-bold text-primary">
                      {Math.round(m.val)}g / {m.target}g
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
                    <div
                      className={cn('h-full rounded-full transition-all', m.color)}
                      style={{ width: `${Math.min(100, (m.val / m.target) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Water Intake Tracker */}
        <Card className="lg:col-span-4 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Droplets className="h-4 w-4 text-purple-bright" />
              <h2 className="text-sm font-bold">Water Intake</h2>
            </div>
            <Badge variant="purple" className="tabular-nums">
              {Math.round((waterMl / profile.waterTargetMl) * 100)}%
            </Badge>
          </div>

          <div className="flex items-center justify-center">
            <ProgressRing
              value={waterMl}
              max={profile.waterTargetMl}
              size={112}
              strokeWidth={9}
              color="var(--accent-purple)"
              ariaLabel="Water intake progress"
            >
              <span className="text-lg font-extrabold tabular-nums">
                {(waterMl / 1000).toFixed(2)}L
              </span>
              <span className="text-[10px] text-muted">
                / {(profile.waterTargetMl / 1000).toFixed(1)}L
              </span>
            </ProgressRing>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Button
              variant="surface"
              size="sm"
              aria-label="Remove 250 ml water"
              onClick={() => adjustWater(-250)}
            >
              <Minus className="h-3 w-3" /> 250
            </Button>
            <Button
              variant="purple"
              size="sm"
              aria-label="Add 250 ml water"
              onClick={() => adjustWater(250)}
            >
              <Plus className="h-3 w-3" /> 250
            </Button>
            <Button
              variant="lime"
              size="sm"
              aria-label="Add 500 ml water"
              onClick={() => adjustWater(500)}
            >
              <Plus className="h-3 w-3" /> 500
            </Button>
          </div>
        </Card>
      </div>

      {/* Meal Slots */}
      <div className="grid gap-4 md:grid-cols-2">
        {MEAL_SLOTS.map(({ type, label }) => {
          const items = mealEntries.filter((e) => e.mealType === type)
          const slotKcal = items.reduce((a, e) => a + e.calories, 0)
          return (
            <Card key={type}>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Utensils className="h-4 w-4 text-lime" />
                  <CardTitle className="text-sm">{label}</CardTitle>
                  <Badge variant="default" className="tabular-nums">{slotKcal} kcal</Badge>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setAddModalSlot(type)}
                  className="text-lime hover:text-lime"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </Button>
              </CardHeader>
              <CardContent className="space-y-2">
                {items.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border-subtle py-6 text-center text-xs text-muted">
                    No items logged yet for {label.toLowerCase()}.
                  </p>
                ) : (
                  items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-recessed px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-primary truncate">{item.foodName}</p>
                        <p className="text-[10px] text-muted tabular-nums">
                          {item.grams}g • P {item.protein}g • C {item.carbs}g • F {item.fat}g
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold text-primary tabular-nums">{item.calories} kcal</span>
                        <button
                          type="button"
                          onClick={() => removeMealEntry(item.id)}
                          className="p-1 text-muted hover:text-danger"
                          aria-label={`Remove ${item.foodName}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Meal History */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Meal History</CardTitle>
          <span className="text-xs text-muted">Daily nutrition summaries (sample)</span>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-border-subtle text-[10px] uppercase tracking-wider text-muted">
                <th className="pb-2 font-medium">Day</th>
                <th className="pb-2 font-medium">Calories</th>
                <th className="pb-2 font-medium">Protein</th>
                <th className="pb-2 font-medium">Carbs</th>
                <th className="pb-2 font-medium">Fat</th>
                <th className="pb-2 text-right font-medium">Water</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {MEAL_HISTORY_SUMMARIES.map((h) => (
                <tr key={h.dateLabel}>
                  <td className="py-2.5 font-semibold text-primary">{h.dateLabel}</td>
                  <td className="py-2.5 text-lime font-semibold">{h.calories} kcal</td>
                  <td className="py-2.5 text-secondary">{h.protein}g</td>
                  <td className="py-2.5 text-secondary">{h.carbs}g</td>
                  <td className="py-2.5 text-secondary">{h.fat}g</td>
                  <td className="py-2.5 text-right text-purple-bright font-semibold">{h.waterMl} ml</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Food Search & Logging Dialog */}
      <Dialog
        open={Boolean(addModalSlot)}
        onOpenChange={(o) => {
          if (!o) {
            setAddModalSlot(null)
            setSelectedFood(null)
          }
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Add Food to {addModalSlot?.toLowerCase()}</DialogTitle>
            <DialogDescription>
              Includes illustrative Indian &amp; vegetarian items. Verified source/licensing seeds arrive in Phase 7.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <Input
                  placeholder="Search dal, paneer, roti, idli, oats..."
                  value={foodSearch}
                  onChange={(e) => setFoodSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Button
                size="sm"
                variant={vegOnly ? 'lime' : 'surface'}
                onClick={() => setVegOnly((v) => !v)}
                className="h-11"
              >
                Veg Only
              </Button>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
              {filteredFoods.map((food) => {
                const factor = food.servingGrams / 100
                const isSelected = selectedFood?.id === food.id
                return (
                  <button
                    key={food.id}
                    type="button"
                    onClick={() => {
                      setSelectedFood(food)
                      setServings(1)
                    }}
                    className={cn(
                      'w-full flex items-center justify-between gap-3 rounded-xl border p-3 text-left text-xs transition-colors',
                      isSelected
                        ? 'border-lime bg-lime-soft'
                        : 'border-border-subtle bg-recessed hover:border-border-strong',
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-primary truncate">{food.name}</span>
                        {food.region === 'INDIAN' && (
                          <Badge variant="amber" className="text-[9px] px-1.5 py-0">IN</Badge>
                        )}
                      </div>
                      <p className="text-[10px] text-muted mt-0.5 tabular-nums">
                        {food.servingLabel} • P {Math.round(food.proteinPer100g * factor)}g • C {Math.round(food.carbsPer100g * factor)}g • F {Math.round(food.fatPer100g * factor)}g
                      </p>
                    </div>
                    <span className="font-bold text-primary tabular-nums shrink-0">
                      {Math.round(food.caloriesPer100g * factor)} kcal
                    </span>
                  </button>
                )
              })}
            </div>

            {selectedFood && (
              <div className="rounded-xl border border-lime/30 bg-recessed p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-primary">{selectedFood.name}</p>
                    <p className="text-[10px] text-muted">{selectedFood.sourceNote}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-secondary">Servings:</span>
                    <Input
                      type="number"
                      min="0.5"
                      max="10"
                      step="0.5"
                      value={servings}
                      onChange={(e) => setServings(Math.max(0.5, Number(e.target.value) || 1))}
                      className="h-8 w-16 px-2 text-xs font-bold"
                    />
                  </div>
                </div>
                <Button variant="lime" onClick={handleAddFood} className="w-full">
                  Add {servings} × {selectedFood.servingLabel}
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
