
"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

type Status = "open" | "in_progress" | "resolved";
type Priority = "low" | "medium" | "high";

type Props = {
  workspaceId: Id<"workspaces">;
};

const statusLabels: Record<Status, string> = {
  open: "Open",
  in_progress: "In Progress",
  resolved: "Resolved",
};

export default function ConversationsPanel({ workspaceId }: Props) {
  const conversations = useQuery(
    api.conversations.getWorkspaceConversations,
    { workspaceId }
  );

  const createConversation = useMutation(
    api.conversations.createConversation
  );

  const updateStatus = useMutation(
    api.conversations.updateConversationStatus
  );

  const updatePriority = useMutation(
    api.conversations.updateConversationPriority
  );

  const sendMessage = useMutation(
    api.messages.sendAgentMessage
  );

  const [selectedId, setSelectedId] =
    useState<Id<"conversations"> | null>(null);

  const [filter, setFilter] = useState<"all" | Status>("all");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [subject, setSubject] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");

  const [reply, setReply] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");

  const selectedConversation = conversations?.find(
    (conversation) => conversation._id === selectedId
  ) ?? null;

  const messages = useQuery(
    api.messages.getConversationMessages,
    selectedId ? { conversationId: selectedId } : "skip"
  );

  const filteredConversations =
    conversations?.filter(
      (conversation) =>
        filter === "all" || conversation.status === filter
    ) ?? [];

  async function handleCreateConversation(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError("");
    setIsCreating(true);

    try {
      const id = await createConversation({
        workspaceId,
        subject,
        customerName,
        customerEmail,
      });

      setSelectedId(id);
      setSubject("");
      setCustomerName("");
      setCustomerEmail("");
      setShowCreateForm(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create conversation."
      );
    } finally {
      setIsCreating(false);
    }
  }

  async function handleSendMessage(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!selectedId || !reply.trim()) return;

    setError("");
    setIsSending(true);

    try {
      await sendMessage({
        conversationId: selectedId,
        content: reply.trim(),
      });

      setReply("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to send message."
      );
    } finally {
      setIsSending(false);
    }
  }

  async function handleStatusChange(status: Status) {
    if (!selectedId) return;

    setError("");

    try {
      await updateStatus({
        conversationId: selectedId,
        status,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update status."
      );
    }
  }

  async function handlePriorityChange(priority: Priority) {
    if (!selectedId) return;

    setError("");

    try {
      await updatePriority({
        conversationId: selectedId,
        priority,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update priority."
      );
    }
  }

  return (
    <section className="mt-10 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 p-5">
        <div>
          <h2 className="text-xl font-bold text-white">
            Customer Conversations
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Manage your customer support inbox.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowCreateForm((current) => !current);
            setError("");
          }}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500"
        >
          {showCreateForm ? "Cancel" : "+ New conversation"}
        </button>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="border-b border-red-900 bg-red-500/10 px-5 py-3 text-sm text-red-400"
        >
          {error}
        </div>
      )}

      {/* Create conversation */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateConversation}
          className="space-y-4 border-b border-slate-800 p-5"
        >
          <h3 className="font-semibold text-white">
            Create customer conversation
          </h3>

          <input
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            placeholder="Conversation subject"
            maxLength={150}
            required
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <input
              value={customerName}
              onChange={(event) =>
                setCustomerName(event.target.value)
              }
              placeholder="Customer name"
              maxLength={100}
              required
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
            />

            <input
              type="email"
              value={customerEmail}
              onChange={(event) =>
                setCustomerEmail(event.target.value)
              }
              placeholder="Customer email"
              required
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>

          <button
            type="submit"
            disabled={isCreating}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {isCreating ? "Creating..." : "Create conversation"}
          </button>
        </form>
      )}

      {/* Status filters */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 p-4">
        {(["all", "open", "in_progress", "resolved"] as const).map(
          (item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`rounded-lg px-3 py-2 text-sm transition ${
                filter === item
                  ? "bg-blue-600 text-white"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {item === "all"
                ? `All (${conversations?.length ?? 0})`
                : statusLabels[item]}
            </button>
          )
        )}
      </div>

      {/* Inbox and conversation details */}
      <div className="grid min-h-[480px] lg:grid-cols-[340px_1fr]">
        {/* Conversation list */}
        <div className="border-b border-slate-800 lg:border-b-0 lg:border-r">
          {conversations === undefined ? (
            <p className="p-5 text-sm text-slate-400">
              Loading conversations...
            </p>
          ) : filteredConversations.length === 0 ? (
            <div className="p-8 text-center">
              <p className="font-medium text-slate-300">
                No conversations found
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Create a conversation to get started.
              </p>
            </div>
          ) : (
            <div className="max-h-[600px] overflow-y-auto">
              {filteredConversations.map((conversation) => (
                <button
                  type="button"
                  key={conversation._id}
                  onClick={() => {
                    setSelectedId(conversation._id);
                    setError("");
                  }}
                  className={`block w-full border-b border-slate-800 p-4 text-left transition hover:bg-slate-800/70 ${
                    selectedId === conversation._id
                      ? "bg-blue-500/10"
                      : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-white">
                      {conversation.customerName}
                    </p>

                    <span className="shrink-0 text-xs text-slate-400">
                      {statusLabels[conversation.status]}
                    </span>
                  </div>

                  <p className="mt-2 truncate text-sm text-slate-300">
                    {conversation.subject}
                  </p>

                  <p className="mt-2 text-xs capitalize text-slate-500">
                    {conversation.priority} priority
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Conversation detail */}
        <div className="flex min-w-0 flex-col">
          {!selectedConversation ? (
            <div className="flex flex-1 items-center justify-center p-8 text-center">
              <div>
                <h3 className="font-semibold text-white">
                  Select a conversation
                </h3>
                <p className="mt-2 text-sm text-slate-400">
                  Choose a customer conversation to view its messages.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Customer information */}
              <div className="space-y-4 border-b border-slate-800 p-5">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    {selectedConversation.subject}
                  </h3>

                  <p className="mt-1 text-sm text-slate-400">
                    {selectedConversation.customerName} ·{" "}
                    {selectedConversation.customerEmail}
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <label className="flex items-center gap-2 text-xs text-slate-400">
                    Status
                    <select
                      value={selectedConversation.status}
                      onChange={(event) =>
                        handleStatusChange(
                          event.target.value as Status
                        )
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-sm text-white"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </label>

                  <label className="flex items-center gap-2 text-xs text-slate-400">
                    Priority
                    <select
                      value={selectedConversation.priority}
                      onChange={(event) =>
                        handlePriorityChange(
                          event.target.value as Priority
                        )
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-sm text-white"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </label>
                </div>
              </div>

              {/* Message history */}
              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                {messages === undefined ? (
                  <p className="text-sm text-slate-400">
                    Loading messages...
                  </p>
                ) : messages.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-500">
                    No messages yet. Send the first reply.
                  </p>
                ) : (
                  messages.map((message) => (
                    <div
                      key={message._id}
                      className={`flex ${
                        message.senderType === "agent"
                          ? "justify-end"
                          : "justify-start"
                      }`}
                    >
                      <div
                        className={`max-w-[85%] rounded-xl px-4 py-3 ${
                          message.senderType === "agent"
                            ? "bg-blue-600 text-white"
                            : "bg-slate-800 text-slate-200"
                        }`}
                      >
                        <p className="mb-1 text-xs font-semibold opacity-70">
                          {message.senderType === "agent"
                            ? "Support agent"
                            : "Customer"}
                        </p>

                        <p className="whitespace-pre-wrap break-words text-sm">
                          {message.content}
                        </p>

                        <p className="mt-2 text-right text-[10px] opacity-60">
                          {new Date(
                            message.createdAt
                          ).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Agent reply */}
              <form
                onSubmit={handleSendMessage}
                className="border-t border-slate-800 p-4"
              >
                <textarea
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  placeholder="Write your reply..."
                  maxLength={5000}
                  rows={3}
                  className="w-full resize-y rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-blue-500"
                />

                <div className="mt-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={isSending || !reply.trim()}
                    className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSending ? "Sending..." : "Send reply"}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
