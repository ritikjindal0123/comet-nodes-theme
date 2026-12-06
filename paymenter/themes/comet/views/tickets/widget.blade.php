<div class="space-y-3">
    @forelse ($tickets as $ticket)
    <a href="{{ route('tickets.show', $ticket) }}" wire:navigate class="block cm-mini-row group">
        <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
                <div class="w-9 h-9 rounded-xl bg-[#161b24] border border-[#232936] flex items-center justify-center text-sky-300 shrink-0">
                    <x-ri-ticket-line class="size-4" />
                </div>
                <div class="min-w-0">
                    <div class="text-sm font-bold text-white group-hover:text-sky-300 transition truncate">#{{ $ticket->id }} - {{ $ticket->subject }}</div>
                    <div class="text-xs text-slate-400 truncate mt-0.5">
                        {{ __('ticket.last_activity') }} {{ $ticket->messages()->orderBy('created_at', 'desc')->first()?->created_at->diffForHumans() }}
                        {{ $ticket->department ? ' - ' . $ticket->department : '' }}
                    </div>
                </div>
            </div>
            <span class="text-[11px] font-bold uppercase tracking-wider shrink-0
                @if ($ticket->status == 'open') text-emerald-400
                @elseif($ticket->status == 'closed') text-slate-500
                @else text-sky-300
                @endif">
                {{ strtoupper($ticket->status) }}
            </span>
        </div>
    </a>
    @empty
    <div class="text-xs text-slate-500 py-3 text-center">{{ __('ticket.no_tickets') }}</div>
    @endforelse
</div>
