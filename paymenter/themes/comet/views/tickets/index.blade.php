<div class="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
            <h1 class="text-2xl sm:text-3xl font-bold text-white tracking-tight">{{ __('navigation.tickets') }}</h1>
            <p class="text-xs sm:text-sm text-slate-400 mt-1">Need technical help or billing assistance? Open a ticket with our team.</p>
        </div>
        <a href="{{ route('tickets.create') }}" wire:navigate class="cm-btn-cyan px-5 py-2.5 text-sm font-bold shrink-0 w-full sm:w-auto justify-center">
            <x-ri-add-line class="size-4" />
            <span>{{ __('ticket.create_ticket') }}</span>
        </a>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        @forelse ($tickets as $ticket)
        <a href="{{ route('tickets.show', $ticket) }}" wire:navigate class="cm-service-card group">
            <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                    <div class="cm-sec-ico shrink-0">
                        <x-ri-ticket-line class="size-5 text-sky-300" />
                    </div>
                    <div class="min-w-0">
                        <div class="text-base font-bold text-white group-hover:text-sky-300 transition truncate">
                            #{{ $ticket->id }} &mdash; {{ $ticket->subject }}
                        </div>
                        <div class="text-xs text-slate-400 mt-0.5">
                            {{ __('ticket.last_activity') }} {{ $ticket->messages()->orderBy('created_at', 'desc')->first()?->created_at->diffForHumans() }}
                            {{ $ticket->department ? ' • ' . $ticket->department : '' }}
                        </div>
                    </div>
                </div>
                <span class="cm-badge shrink-0
                    @if ($ticket->status == 'open') cm-badge-green
                    @elseif($ticket->status == 'closed') cm-badge-red
                    @else cm-badge-cyan
                    @endif">
                    {{ ucfirst($ticket->status) }}
                </span>
            </div>
        </a>
        @empty
        <div class="cm-card p-8 text-center md:col-span-2 text-sm text-slate-400">
            {{ __('ticket.no_tickets') }}
        </div>
        @endforelse
    </div>

    <div>
        {{ $tickets->links() }}
    </div>
</div>
