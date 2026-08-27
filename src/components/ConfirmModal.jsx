"use client";

export default function ConfirmModal({
  open,
  icon = "⚠️",
  title,
  message,
  confirmText = "Yes",
  cancelText = "No",
  confirming = false,
  onCancel,
  onConfirm,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-950 p-6 shadow-2xl shadow-black/50">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-red-500/20 bg-red-500/10 text-xl">
          {icon}
        </div>

        <h2 className="mt-4 text-center text-xl font-bold text-white">
          {title}
        </h2>

        <p className="mt-2 text-center text-sm leading-6 text-slate-400">
          {message}
        </p>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            disabled={confirming}
            onClick={onCancel}
            className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {cancelText}
          </button>

          <button
            type="button"
            disabled={confirming}
            onClick={onConfirm}
            className="flex-1 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-300 transition hover:bg-red-500/20 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {confirming ? "Please wait..." : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
