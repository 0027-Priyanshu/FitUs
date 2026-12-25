import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Bot,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { SkeletonCard } from '@/components/common/States'
import { fitusApi } from '@/services/fitusApi'
import { queryKeys } from '@/services/queryKeys'
import { useFitUsStore } from '@/store/useFitUsStore'
import { cn } from '@/lib/utils'

const STARTER_PROMPTS = [
  'Analyze my fitness progress',
  "Suggest today's workout",
  'Review my nutrition today',
  'Help me reach my protein goal',
  'Summarize my last 30 days',
]

export function AiAssistantPage() {
  const queryClient = useQueryClient()
  const pushToast = useFitUsStore((s) => s.pushToast)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')

  const statusQuery = useQuery({
    queryKey: queryKeys.ai.status,
    queryFn: ({ signal }) => fitusApi.ai.status(signal),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  })

  const conversationsQuery = useQuery({
    queryKey: queryKeys.ai.conversations,
    queryFn: ({ signal }) => fitusApi.ai.listConversations(0, 30, signal),
    staleTime: 30_000,
  })

  const detailQuery = useQuery({
    queryKey: queryKeys.ai.conversationDetail(selectedId ?? ''),
    queryFn: ({ signal }) => fitusApi.ai.getConversation(selectedId!, signal),
    enabled: Boolean(selectedId),
  })

  const createConvMutation = useMutation({
    mutationFn: (title?: string) => fitusApi.ai.createConversation(title),
    onSuccess: (conv) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.ai.conversations })
      setSelectedId(conv.id)
    },
    onError: (err: unknown) => {
      pushToast({ title: 'Could not start chat', description: err instanceof Error ? err.message : undefined, variant: 'danger' })
    },
  })

  const deleteConvMutation = useMutation({
    mutationFn: (id: string) => fitusApi.ai.deleteConversation(id),
    onSuccess: (_, id) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.ai.conversations })
      if (selectedId === id) setSelectedId(null)
      pushToast({ title: 'Conversation deleted', variant: 'default' })
    },
  })

  const sendMutation = useMutation({
    mutationFn: async (text: string) => {
      let convId = selectedId
      if (!convId) {
        const created = await fitusApi.ai.createConversation(text.slice(0, 48))
        convId = created.id
        setSelectedId(convId)
      }
      return fitusApi.ai.sendMessage(convId, text)
    },
    onSuccess: () => {
      setDraft('')
      void queryClient.invalidateQueries({ queryKey: queryKeys.ai.status })
      void queryClient.invalidateQueries({ queryKey: queryKeys.ai.conversations })
      if (selectedId) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.ai.conversationDetail(selectedId) })
      }
    },
    onError: (err: unknown) => {
      pushToast({
        title: 'AI request failed',
        description: err instanceof Error ? err.message : 'Check provider configuration.',
        variant: 'danger',
      })
    },
  })

  const handleSend = (text?: string) => {
    const content = (text ?? draft).trim()
    if (!content || sendMutation.isPending) return
    sendMutation.mutate(content)
  }

  const status = statusQuery.data
  const conversations = conversationsQuery.data?.items ?? []
  const messages = detailQuery.data?.messages ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Fitness Assistant"
        subtitle="Personalized guidance grounded in your actual FitUs profile, workouts, analytics, and nutrition."
        actions={
          <Button
            variant="lime"
            size="sm"
            disabled={createConvMutation.isPending}
            onClick={() => createConvMutation.mutate(undefined)}
          >
            <MessageSquarePlus className="h-4 w-4" /> New Chat
          </Button>
        }
      />

      {/* Provider Status Banner */}
      {status && !status.configured && (
        <div className="flex items-start justify-between gap-3 rounded-2xl border border-amber-accent/35 bg-amber-accent/10 p-3.5 text-xs text-secondary">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-accent shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-primary">AI Provider Not Configured ({status.provider})</p>
              <p className="mt-0.5">{status.message}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            disabled={statusQuery.isFetching}
            onClick={() => void statusQuery.refetch()}
            className="shrink-0"
          >
            {statusQuery.isFetching ? 'Checking...' : 'Recheck'}
          </Button>
        </div>
      )}

      {/* Privacy / Context Notice */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-purple/25 bg-purple-soft/40 p-3 text-xs text-secondary">
        <ShieldCheck className="h-4 w-4 text-purple-bright shrink-0 mt-0.5" />
        <span>
          <strong className="text-primary">Read-only FitUs Context:</strong> Uses summarized workout, goal, analytics, and nutrition data for your account only. Never modifies your records or diagnoses medical conditions.
        </span>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Conversation Sidebar */}
        <Card className="lg:col-span-4 p-4 space-y-3 h-fit max-h-[560px] overflow-y-auto">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-primary">Conversations</h2>
            <Badge variant="default">{conversations.length}</Badge>
          </div>
          {conversationsQuery.isLoading ? (
            <SkeletonCard className="h-24" />
          ) : conversations.length === 0 ? (
            <p className="text-xs text-muted py-6 text-center">
              No conversations yet. Start a chat or pick a prompt.
            </p>
          ) : (
            <div className="space-y-1.5">
              {conversations.map((c) => (
                <div
                  key={c.id}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors',
                    selectedId === c.id
                      ? 'border-lime/50 bg-lime-soft/40 text-primary'
                      : 'border-border-subtle bg-recessed text-secondary hover:text-primary',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className="flex-1 text-left truncate font-semibold"
                  >
                    {c.title}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${c.title}`}
                    onClick={() => deleteConvMutation.mutate(c.id)}
                    className="p-1 text-muted hover:text-danger shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Chat Area */}
        <Card className="lg:col-span-8 flex flex-col min-h-[480px] p-4 sm:p-5">
          <div className="flex-1 space-y-3 overflow-y-auto pb-4 max-h-[440px]">
            {!selectedId && messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center py-8 space-y-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-soft text-purple-bright">
                  <Bot className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-primary">How can I help with your training today?</h3>
                  <p className="text-xs text-muted max-w-md">
                    Starter prompts send real requests to your configured AI provider with your FitUs summary context.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 max-w-lg">
                  {STARTER_PROMPTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      disabled={sendMutation.isPending}
                      onClick={() => handleSend(p)}
                      className="rounded-full border border-border-subtle bg-recessed px-3.5 py-1.5 text-xs font-medium text-secondary hover:border-lime/50 hover:text-primary transition-colors"
                    >
                      <Sparkles className="inline h-3 w-3 mr-1 text-lime" />
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            ) : detailQuery.isLoading ? (
              <SkeletonCard className="h-40" />
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={cn(
                    'flex flex-col gap-1 max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap',
                    m.role === 'USER'
                      ? 'ml-auto bg-lime text-lime-ink font-medium'
                      : 'mr-auto border border-border-subtle bg-recessed text-primary',
                  )}
                >
                  <span>{m.content}</span>
                  {m.role === 'ASSISTANT' && m.model && (
                    <span className="text-[10px] text-muted pt-1">
                      {m.provider} • {m.model}
                      {m.completionTokens != null ? ` • ${m.completionTokens} tok` : ''}
                    </span>
                  )}
                </div>
              ))
            )}
            {sendMutation.isPending && (
              <div className="mr-auto rounded-2xl border border-border-subtle bg-recessed px-4 py-3 text-xs text-muted animate-pulse">
                Thinking with your FitUs context...
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSend()
            }}
            className="flex items-center gap-2 border-t border-border-subtle pt-3"
          >
            <Input
              placeholder="Ask about workouts, nutrition, protein, or progress..."
              value={draft}
              maxLength={2000}
              disabled={sendMutation.isPending}
              onChange={(e) => setDraft(e.target.value)}
              className="flex-1 text-xs"
            />
            <Button
              type="submit"
              variant="lime"
              size="sm"
              disabled={!draft.trim() || sendMutation.isPending}
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}
