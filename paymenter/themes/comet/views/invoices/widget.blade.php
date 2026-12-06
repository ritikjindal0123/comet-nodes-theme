<div class="space-y-3">
    @forelse ($invoices as $invoice)
    <a href="{{ route('invoices.show', $invoice) }}" wire:navigate class="block cm-mini-row group">
        <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
                <div class="w-9 h-9 rounded-xl bg-[#161b24] border border-[#232936] flex items-center justify-center text-sky-300 shrink-0">
                    <x-ri-bill-line class="size-4" />
                </div>
                <div class="min-w-0">
                    <div class="text-sm font-bold text-white group-hover:text-sky-300 transition truncate">
                        {{ !$invoice->number && config('settings.invoice_proforma', false) ? __('invoices.proforma_invoice', ['id' => $invoice->id]) : __('invoices.invoice', ['id' => $invoice->number]) }}
                        <span class="text-slate-500 font-normal mx-1">&bull;</span>
                        <span class="text-sky-300">{{ $invoice->formattedTotal }}</span>
                    </div>
                    @foreach ($invoice->items as $item)
                    <div class="text-xs text-slate-400 truncate mt-0.5">{{ $item->description }} ({{ $invoice->created_at->format('d M Y') }})</div>
                    @endforeach
                </div>
            </div>
            <span class="text-[11px] font-bold uppercase tracking-wider shrink-0
                @if ($invoice->status == 'paid') text-emerald-400
                @elseif($invoice->status == 'cancelled') text-slate-400
                @else text-amber-400
                @endif">
                {{ strtoupper($invoice->status) }}
            </span>
        </div>
    </a>
    @empty
    <div class="text-xs text-slate-500 py-3 text-center">{{ __('invoices.no_invoices') }}</div>
    @endforelse
</div>
