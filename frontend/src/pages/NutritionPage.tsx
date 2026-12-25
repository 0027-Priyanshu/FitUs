import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Droplets,
  Minus,
  Plus,
  Search,
  Settings2,
  Trash2,
  Utensils,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { PageHeader } from '@/components/common/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input, Label } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ProgressRing } from '@/components/common/ProgressRing'
import { EmptyState, ErrorStateCard, SkeletonCard } from '@/components/common/States'
import {
  fitusApi,
  type AnalyticsPeriod,
  type FoodDto,
  type MealEntryDto,
} from '@/services/fitusApi'
import { queryKeys } from '@/services/queryKeys'
import { useFitUsStore } from '@/store/useFitUsStore'
import { cn, formatNumber } from '@/lib/utils'

type MealType = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK'

const MEAL_SLOTS: Array<{ type: MealType; label: string }> = [
  { type: 'BREAKFAST', label: 'Breakfast' },
  { type: 'LUNCH', label: 'Lunch' },
  { type: 'DINNER', label: 'Dinner' },
  { type: 'SNACK', label: 'Snacks' },
]

const FOOD_CATEGORIES = ['ALL', 'GRAINS', 'LEGUMES', 'DAIRY', 'BREAKFAST', 'MEALS', 'PROTEIN', 'VEGETABLES', 'FRUITS', 'NUTS_SEEDS']

const TOOLTIP_STYLE = {
  backgroundColor: '#1A1D2B',
  border: '1px solid rgba(255,255,255,0.14)',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#F5F7FA',
}

export function NutritionPage() {
  const queryClient = useQueryClient()
  const pushToast = useFitUsStore((s) => s.pushToast)

  const [tab, setTab] = useState<'daily' | 'history'>('daily')
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [historyPeriod, setHistoryPeriod] = useState<AnalyticsPeriod>('30D')

  // Add food modal state
  const [addSlot, setAddSlot] = useState<MealType | null>(null)
  const [foodSearch, setFoodSearch] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [foodCategory, setFoodCategory] = useState('ALL')
  const [vegOnly, setVegOnly] = useState(false)
  const [selectedFood, setSelectedFood] = useState<FoodDto | null>(null)
  const [quantity, setQuantity] = useState('1')

  // Custom food modal state
  const [customOpen, setCustomOpen] = useState(false)
  const [cfName, setCfName] = useState('')
  const [cfCat, setCfCat] = useState('MEALS')
  const [cfCal, setCfCal] = useState('150')
  const [cfPro, setCfPro] = useState('10')
  const [cfCarb, setCfCarb] = useState('20')
  const [cfFat, setCfFat] = useState('4')
  const [cfVeg, setCfVeg] = useState(true)

  // Targets modal state
  const [targetsOpen, setTargetsOpen] = useState(false)
  const [tCal, setTCal] = useState('2200')
  const [tPro, setTPro] = useState('120')
  const [tCarb, setTCarb] = useState('260')
  const [tFat, setTFat] = useState('70')
  const [tWater, setTWater] = useState('2500')

  // Edit meal quantity
  const [editEntry, setEditEntry] = useState<MealEntryDto | null>(null)
  const [editQty, setEditQty] = useState('1')

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(foodSearch.trim()), 250)
    return () => window.clearTimeout(t)
  }, [foodSearch])

  const dailyQuery = useQuery({
    queryKey: queryKeys.nutrition.daily(selectedDate),
    queryFn: ({ signal }) => fitusApi.nutrition.daily(selectedDate, signal),
    staleTime: 30_000,
  })

  const foodsQuery = useQuery({
    queryKey: queryKeys.nutrition.foods(debouncedQ, foodCategory, vegOnly, 0),
    queryFn: ({ signal }) =>
      fitusApi.nutrition.foods(
        { q: debouncedQ, category: foodCategory, vegOnly, page: 0, size: 30 },
        signal,
      ),
    enabled: Boolean(addSlot),
    staleTime: 60_000,
  })

  const historyQuery = useQuery({
    queryKey: queryKeys.nutrition.history(historyPeriod),
    queryFn: ({ signal }) => fitusApi.nutrition.history(historyPeriod, signal),
    enabled: tab === 'history',
    staleTime: 60_000,
  })

  const invalidateNutrition = () => {
    void queryClient.invalidateQueries({ queryKey: ['nutrition'] })
  }

  const logMealMutation = useMutation({
    mutationFn: () =>
      fitusApi.nutrition.logMeal({
        foodId: selectedFood!.id,
        localDate: selectedDate,
        mealType: addSlot!,
        servingId: selectedFood!.servings[0]?.id,
        quantity: Number(quantity) || 1,
      }),
    onSuccess: () => {
      invalidateNutrition()
      setSelectedFood(null)
      setQuantity('1')
      setAddSlot(null)
      pushToast({ title: 'Food logged', variant: 'lime' })
    },
    onError: (err: unknown) => {
      pushToast({ title: 'Could not log food', description: err instanceof Error ? err.message : undefined, variant: 'danger' })
    },
  })

  const updateMealMutation = useMutation({
    mutationFn: () =>
      fitusApi.nutrition.updateMeal(editEntry!.id, {
        quantity: Number(editQty) || 1,
      }),
    onSuccess: () => {
      invalidateNutrition()
      setEditEntry(null)
      pushToast({ title: 'Entry updated', variant: 'lime' })
    },
    onError: (err: unknown) => {
      pushToast({ title: 'Update failed', description: err instanceof Error ? err.message : undefined, variant: 'danger' })
    },
  })

  const deleteMealMutation = useMutation({
    mutationFn: (id: string) => fitusApi.nutrition.deleteMeal(id),
    onSuccess: () => {
      invalidateNutrition()
      pushToast({ title: 'Entry removed', variant: 'default' })
    },
  })

  const waterMutation = useMutation({
    mutationFn: (nextMl: number) => fitusApi.nutrition.updateWater(Math.max(0, nextMl), selectedDate),
    onSuccess: () => invalidateNutrition(),
  })

  const createFoodMutation = useMutation({
    mutationFn: () =>
      fitusApi.nutrition.createFood({
        name: cfName.trim(),
        category: cfCat,
        isVegetarian: cfVeg,
        caloriesPer100g: Number(cfCal) || 0,
        proteinPer100g: Number(cfPro) || 0,
        carbsPer100g: Number(cfCarb) || 0,
        fatPer100g: Number(cfFat) || 0,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['nutrition', 'foods'] })
      setCustomOpen(false)
      setCfName('')
      setSelectedFood(created)
      pushToast({ title: 'Custom food created', variant: 'lime' })
    },
    onError: (err: unknown) => {
      pushToast({ title: 'Could not create food', description: err instanceof Error ? err.message : undefined, variant: 'danger' })
    },
  })

  const updateTargetsMutation = useMutation({
    mutationFn: () =>
      fitusApi.nutrition.updateTargets({
        dailyCalorieTarget: Number(tCal) || 2200,
        proteinTargetG: Number(tPro) || 120,
        carbsTargetG: Number(tCarb) || 260,
        fatTargetG: Number(tFat) || 70,
        waterTargetMl: Number(tWater) || 2500,
      }),
    onSuccess: () => {
      invalidateNutrition()
      setTargetsOpen(false)
      pushToast({ title: 'Nutrition targets updated', variant: 'lime' })
    },
    onError: (err: unknown) => {
      pushToast({ title: 'Update failed', description: err instanceof Error ? err.message : undefined, variant: 'danger' })
    },
  })

  const daily = dailyQuery.data

  const openTargetsModal = () => {
    const t = daily?.targets
    setTCal(String(t?.dailyCalorieTarget ?? 2200))
    setTPro(String(t?.proteinTargetG ?? 120))
    setTCarb(String(t?.carbsTargetG ?? 260))
    setTFat(String(t?.fatTargetG ?? 70))
    setTWater(String(t?.waterTargetMl ?? 2500))
    setTargetsOpen(true)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nutrition & Hydration"
        subtitle="Log Indian & everyday foods with immutable nutritional snapshots, daily targets, and trends."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              aria-label="Select nutrition date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-9 w-36 text-xs"
            />
            <Button variant="surface" size="sm" onClick={openTargetsModal}>
              <Settings2 className="h-3.5 w-3.5" /> Targets
            </Button>
            <Button variant="lime" size="sm" onClick={() => setAddSlot('LUNCH')}>
              <Plus className="h-4 w-4" /> Log Food
            </Button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-border-subtle">
        {(['daily', 'history'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              'relative pb-3 text-sm font-semibold capitalize transition-colors',
              tab === t ? 'text-lime' : 'text-secondary hover:text-primary',
            )}
          >
            {t === 'daily' ? 'Daily Log' : 'History & Trends'}
            {tab === t && <span className="absolute bottom-0 inset-x-0 h-0.5 rounded-full bg-lime" />}
          </button>
        ))}
      </div>

      {tab === 'daily' ? (
        dailyQuery.isLoading ? (
          <div className="space-y-4">
            <SkeletonCard className="h-44" />
            <SkeletonCard className="h-56" />
          </div>
        ) : dailyQuery.isError || !daily ? (
          <ErrorStateCard
            title="Could not load nutrition log"
            onRetry={() => void dailyQuery.refetch()}
          />
        ) : (
          <>
            {/* Daily Overview + Hydration */}
            <div className="grid gap-5 lg:grid-cols-12">
              <Card className="lg:col-span-8 p-5 sm:p-6">
                <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                  <ProgressRing
                    value={daily.totals.caloriesKcal}
                    max={daily.targets.dailyCalorieTarget}
                    size={140}
                    strokeWidth={11}
                    color="var(--accent-lime)"
                    ariaLabel="Daily calories progress"
                  >
                    <span className="text-2xl font-extrabold tabular-nums">
                      {formatNumber(Math.round(daily.totals.caloriesKcal))}
                    </span>
                    <span className="text-[11px] text-muted">
                      of {formatNumber(daily.targets.dailyCalorieTarget)} kcal
                    </span>
                  </ProgressRing>

                  <div className="flex-1 space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="text-base font-bold">Daily Macro Breakdown</h2>
                      <span className={cn('text-xs font-semibold tabular-nums', daily.caloriesProgress.exceeded ? 'text-amber-accent' : 'text-emerald-accent')}>
                        {daily.caloriesProgress.exceeded
                          ? 'Target exceeded'
                          : `${Math.round(daily.caloriesProgress.remaining)} kcal remaining`}
                      </span>
                    </div>

                    {[
                      { label: 'Protein', prog: daily.proteinProgress, color: 'bg-lime' },
                      { label: 'Carbs', prog: daily.carbsProgress, color: 'bg-purple' },
                      { label: 'Fat', prog: daily.fatProgress, color: 'bg-amber-accent' },
                    ].map(({ label, prog, color }) => (
                      <div key={label} className="space-y-1">
                        <div className="flex justify-between text-xs tabular-nums">
                          <span className="font-medium text-secondary">{label}</span>
                          <span className="font-bold text-primary">
                            {Math.round(prog.consumed)}g / {prog.target}g ({prog.completionPct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
                          <div
                            className={cn('h-full rounded-full transition-all', color)}
                            style={{ width: `${Math.min(100, Math.max(0, prog.completionPct))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>

              <Card className="lg:col-span-4 p-5 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Droplets className="h-4 w-4 text-purple-bright" />
                    <h2 className="text-sm font-bold">Water Intake</h2>
                  </div>
                  <Badge variant="purple" className="tabular-nums">
                    {Math.min(100, Math.round((daily.waterMl / Math.max(1, daily.targets.waterTargetMl)) * 100))}%
                  </Badge>
                </div>

                <div className="flex items-center justify-center">
                  <ProgressRing
                    value={daily.waterMl}
                    max={daily.targets.waterTargetMl}
                    size={112}
                    strokeWidth={9}
                    color="var(--accent-purple)"
                    ariaLabel="Water intake progress"
                  >
                    <span className="text-lg font-extrabold tabular-nums">
                      {(daily.waterMl / 1000).toFixed(2)}L
                    </span>
                    <span className="text-[10px] text-muted">
                      / {(daily.targets.waterTargetMl / 1000).toFixed(1)}L
                    </span>
                  </ProgressRing>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <Button
                    variant="surface"
                    size="sm"
                    disabled={waterMutation.isPending}
                    onClick={() => waterMutation.mutate(daily.waterMl - 250)}
                  >
                    <Minus className="h-3 w-3" /> 250
                  </Button>
                  <Button
                    variant="purple"
                    size="sm"
                    disabled={waterMutation.isPending}
                    onClick={() => waterMutation.mutate(daily.waterMl + 250)}
                  >
                    <Plus className="h-3 w-3" /> 250
                  </Button>
                  <Button
                    variant="lime"
                    size="sm"
                    disabled={waterMutation.isPending}
                    onClick={() => waterMutation.mutate(daily.waterMl + 500)}
                  >
                    <Plus className="h-3 w-3" /> 500
                  </Button>
                </div>
              </Card>
            </div>

            {/* Meal Slots */}
            <div className="grid gap-4 md:grid-cols-2">
              {MEAL_SLOTS.map(({ type, label }) => {
                const items = daily.entries.filter((e) => e.mealType === type)
                const slotKcal = Math.round(items.reduce((a, e) => a + e.caloriesKcal, 0))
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
                        onClick={() => setAddSlot(type)}
                        className="text-lime hover:text-lime"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add
                      </Button>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {items.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-border-subtle py-6 text-center text-xs text-muted">
                          No items logged for {label.toLowerCase()}.
                        </p>
                      ) : (
                        items.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-recessed px-3 py-2.5 text-xs"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setEditEntry(item)
                                setEditQty(String(item.quantity))
                              }}
                              className="text-left min-w-0 flex-1 hover:text-lime transition-colors"
                            >
                              <p className="font-semibold text-primary truncate">{item.foodNameSnapshot}</p>
                              <p className="text-[11px] text-muted tabular-nums">
                                {item.quantity} × {item.servingLabelSnapshot} ({Math.round(item.grams)}g) • P {Math.round(item.proteinG)}g • C {Math.round(item.carbsG)}g • F {Math.round(item.fatG)}g
                              </p>
                            </button>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-bold text-lime tabular-nums">
                                {Math.round(item.caloriesKcal)} kcal
                              </span>
                              <button
                                type="button"
                                aria-label={`Remove ${item.foodNameSnapshot}`}
                                onClick={() => deleteMealMutation.mutate(item.id)}
                                className="p-1 text-secondary hover:text-danger"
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
          </>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-primary">Logged Day Trends</h2>
            <div className="inline-flex rounded-xl border border-border-subtle bg-surface p-1">
              {(['7D', '30D', '90D'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setHistoryPeriod(p)}
                  className={cn(
                    'rounded-lg px-3 py-1 text-xs font-semibold',
                    historyPeriod === p ? 'bg-lime text-lime-ink' : 'text-secondary hover:text-primary',
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {historyQuery.isLoading ? (
            <SkeletonCard className="h-64" />
          ) : historyQuery.isError || !historyQuery.data ? (
            <ErrorStateCard title="Could not load nutrition history" onRetry={() => void historyQuery.refetch()} />
          ) : historyQuery.data.loggedDays === 0 ? (
            <EmptyState
              icon={Utensils}
              title="No logged nutrition days yet"
              description="Log meals in the Daily Log tab to see calorie and macro averages."
            />
          ) : (
            <Card className="p-5 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center tabular-nums">
                <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                  <p className="text-lg font-extrabold text-lime">{Math.round(historyQuery.data.avgCaloriesKcal)}</p>
                  <p className="text-[10px] text-muted">Avg kcal / logged day</p>
                </div>
                <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                  <p className="text-lg font-extrabold text-primary">{Math.round(historyQuery.data.avgProteinG)}g</p>
                  <p className="text-[10px] text-muted">Avg Protein</p>
                </div>
                <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                  <p className="text-lg font-extrabold text-purple-bright">{Math.round(historyQuery.data.avgCarbsG)}g</p>
                  <p className="text-[10px] text-muted">Avg Carbs</p>
                </div>
                <div className="rounded-xl border border-border-subtle bg-recessed p-3">
                  <p className="text-lg font-extrabold text-amber-accent">{historyQuery.data.loggedDays}</p>
                  <p className="text-[10px] text-muted">Logged Days</p>
                </div>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={historyQuery.data.days}>
                    <XAxis dataKey="date" stroke="#6C7388" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#6C7388" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="caloriesKcal" fill="#C5F82A" radius={[6, 6, 0, 0]} maxBarSize={24} name="Calories (kcal)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Add Food Modal */}
      <Dialog open={Boolean(addSlot)} onOpenChange={(o) => !o && setAddSlot(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Log Food — {addSlot}</DialogTitle>
            <DialogDescription>Search reference Indian &amp; everyday foods or add a private custom food.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <Input
                  placeholder="Search roti, dal, paneer, oats..."
                  value={foodSearch}
                  onChange={(e) => setFoodSearch(e.target.value)}
                  className="pl-9 h-10 text-xs"
                />
              </div>
              <select
                value={foodCategory}
                onChange={(e) => setFoodCategory(e.target.value)}
                className="h-10 rounded-xl border border-border-subtle bg-recessed px-3 text-xs text-primary focus:border-lime focus:outline-none"
              >
                {FOOD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c === 'ALL' ? 'All Categories' : c.replace(/_/g, ' ')}</option>
                ))}
              </select>
              <label className="flex items-center gap-1.5 text-xs text-secondary cursor-pointer px-2">
                <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="accent-lime" />
                Veg only
              </label>
              <Button variant="surface" size="sm" onClick={() => setCustomOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Custom
              </Button>
            </div>

            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
              {foodsQuery.isLoading ? (
                <SkeletonCard className="h-20" />
              ) : (foodsQuery.data?.items ?? []).map((food) => {
                const active = selectedFood?.id === food.id
                return (
                  <button
                    key={food.id}
                    type="button"
                    onClick={() => setSelectedFood(food)}
                    className={cn(
                      'w-full flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-xs transition-colors',
                      active ? 'border-lime bg-lime-soft/50' : 'border-border-subtle bg-recessed hover:border-border-strong',
                    )}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-primary truncate">{food.name}</p>
                      <p className="text-[10px] text-muted tabular-nums">
                        {food.caloriesPer100g} kcal / 100g • P {food.proteinPer100g}g • C {food.carbsPer100g}g • F {food.fatPer100g}g
                      </p>
                    </div>
                    <Badge variant={food.isVegetarian ? 'emerald' : 'default'} className="shrink-0 text-[9px]">
                      {food.isVegetarian ? 'VEG' : 'NON-VEG'}
                    </Badge>
                  </button>
                )
              })}
            </div>

            {selectedFood && (
              <div className="rounded-xl border border-lime/30 bg-recessed p-3 flex flex-wrap items-end justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-primary">{selectedFood.name}</p>
                  <p className="text-[11px] text-muted">
                    Serving: {selectedFood.servings[0]?.label ?? '100g'}
                  </p>
                </div>
                <div className="flex items-end gap-2">
                  <div>
                    <Label htmlFor="log-qty" className="text-[10px]">Quantity</Label>
                    <Input
                      id="log-qty"
                      type="number"
                      step="0.5"
                      min="0.1"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="h-9 w-20 text-xs"
                    />
                  </div>
                  <Button
                    variant="lime"
                    size="sm"
                    disabled={logMealMutation.isPending}
                    onClick={() => logMealMutation.mutate()}
                  >
                    {logMealMutation.isPending ? 'Adding...' : 'Add Entry'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Custom Food Modal */}
      <Dialog open={customOpen} onOpenChange={setCustomOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Custom Food</DialogTitle>
            <DialogDescription>Private to your account. Enter nutritional values per 100g.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="cf-name">Name *</Label>
              <Input id="cf-name" value={cfName} onChange={(e) => setCfName(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="cf-cat">Category</Label>
                <select id="cf-cat" value={cfCat} onChange={(e) => setCfCat(e.target.value)} className="flex h-10 w-full rounded-xl border border-border-subtle bg-recessed px-3 text-xs text-primary">
                  {FOOD_CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 self-end h-10 text-xs text-secondary cursor-pointer">
                <input type="checkbox" checked={cfVeg} onChange={(e) => setCfVeg(e.target.checked)} className="accent-lime" />
                Vegetarian
              </label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div><Label className="text-[10px]">kcal / 100g</Label><Input type="number" value={cfCal} onChange={(e) => setCfCal(e.target.value)} /></div>
              <div><Label className="text-[10px]">Protein (g)</Label><Input type="number" value={cfPro} onChange={(e) => setCfPro(e.target.value)} /></div>
              <div><Label className="text-[10px]">Carbs (g)</Label><Input type="number" value={cfCarb} onChange={(e) => setCfCarb(e.target.value)} /></div>
              <div><Label className="text-[10px]">Fat (g)</Label><Input type="number" value={cfFat} onChange={(e) => setCfFat(e.target.value)} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setCustomOpen(false)}>Cancel</Button>
              <Button variant="lime" disabled={!cfName.trim() || createFoodMutation.isPending} onClick={() => createFoodMutation.mutate()}>
                Save Food
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Meal Quantity Modal */}
      <Dialog open={Boolean(editEntry)} onOpenChange={(o) => !o && setEditEntry(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Quantity</DialogTitle>
            <DialogDescription>{editEntry?.foodNameSnapshot} ({editEntry?.servingLabelSnapshot})</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="eq-input">Quantity</Label>
              <Input id="eq-input" type="number" step="0.5" min="0.1" value={editQty} onChange={(e) => setEditQty(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditEntry(null)}>Cancel</Button>
              <Button variant="lime" disabled={updateMealMutation.isPending} onClick={() => updateMealMutation.mutate()}>
                Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Targets Modal */}
      <Dialog open={targetsOpen} onOpenChange={setTargetsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Daily Nutrition Targets</DialogTitle>
            <DialogDescription>Saved directly on your active fitness goal.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-xs">Calories (kcal)</Label><Input type="number" value={tCal} onChange={(e) => setTCal(e.target.value)} /></div>
            <div><Label className="text-xs">Protein (g)</Label><Input type="number" value={tPro} onChange={(e) => setTPro(e.target.value)} /></div>
            <div><Label className="text-xs">Carbs (g)</Label><Input type="number" value={tCarb} onChange={(e) => setTCarb(e.target.value)} /></div>
            <div><Label className="text-xs">Fat (g)</Label><Input type="number" value={tFat} onChange={(e) => setTFat(e.target.value)} /></div>
            <div className="col-span-2"><Label className="text-xs">Water (ml)</Label><Input type="number" value={tWater} onChange={(e) => setTWater(e.target.value)} /></div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <Button variant="ghost" onClick={() => setTargetsOpen(false)}>Cancel</Button>
            <Button variant="lime" disabled={updateTargetsMutation.isPending} onClick={() => updateTargetsMutation.mutate()}>
              Save Targets
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
