<div class="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <div>
        <h1 class="text-2xl sm:text-3xl font-bold text-white tracking-tight">Billing &amp; Invoices</h1>
        <p class="text-xs sm:text-sm text-slate-400 mt-1">View your payment history and outstanding invoices.</p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        @forelse ($invoices as $invoice)
        <div class="cm-invoice-card">
            <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                    <div class="cm-sec-ico shrink-0">
                        <x-ri-bill-line class="size-5 text-sky-300" />
                    </div>
                    <div class="min-w-0">
                        <div class="text-base font-bold text-white truncate">
                            {{ !$invoice->number && config('settings.invoice_proforma', false) ? __('invoices.proforma_invoice', ['id' => $invoice->id]) : __('invoices.invoice', ['id' => $invoice->number]) }}
                        </div>
                        <div class="text-xs text-slate-400 mt-0.5">{{ $invoice->created_at->format('M d, Y') }}</div>
                    </div>
                </div>
                <span class="text-xs font-bold uppercase tracking-wider shrink-0
                    @if ($invoice->status == 'paid') text-emerald-400
                    @elseif($invoice->status == 'cancelled') text-slate-400
                    @else text-amber-400
                    @endif">
                    {{ strtoupper($invoice->status) }}
                </span>
            </div>

            @if($invoice->items->count() > 0)
            <div class="mt-4 px-3.5 py-2.5 rounded-xl bg-[#0a0c10] border border-[#1a1f29] text-xs text-slate-300 space-y-1">
                @foreach ($invoice->items as $item)
                    <div class="truncate">{{ $item->description }}</div>
                @endforeach
            </div>
            @endif

            <div class="flex items-end justify-between gap-3 mt-4 pt-3 border-t border-[#1e222b]">
                <div>
                    <div class="text-[10px] font-bold uppercase tracking-widest text-slate-500">AMOUNT DUE</div>
                    <div class="text-lg font-extrabold text-white mt-0.5">{{ $invoice->formattedTotal }}</div>
                </div>
                <a href="{{ route('invoices.show', $invoice) }}" wire:navigate class="cm-viewall-pill">
                    <span>VIEW DETAILS</span>
                    <x-ri-arrow-right-line class="size-3.5" />
                </a>
            </div>
        </div>
        @empty
        <div class="cm-card p-8 text-center md:col-span-2 text-sm text-slate-400">
            {{ __('invoices.no_invoices') }}
        </div>
        @endforelse
    </div>

    <div>
        {{ $invoices->links() }}
    </div>
</div>
