<div class="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
    <div @if ($checkPayment) wire:poll.5s="checkPaymentStatus" @endif>
        @if ($this->pay || $showPayModal)
            @include('invoices.partials.payment-modal')
        @endif

        <div class="flex items-center justify-between gap-3 mb-4">
            <a href="{{ route('invoices') }}" wire:navigate class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-sky-300 transition">
                <x-ri-arrow-left-line class="size-4" />
                <span>Back to Invoices</span>
            </a>

            <button type="button" wire:click="downloadPDF" class="cm-viewall-pill">
                <span wire:loading wire:target="downloadPDF">
                    <x-ri-loader-5-fill class="size-4 animate-spin" />
                </span>
                <span wire:loading.remove wire:target="downloadPDF" class="inline-flex items-center gap-1.5">
                    <x-ri-download-2-line class="size-3.5" />
                    <span>{{ __('invoices.download_pdf') }}</span>
                </span>
            </button>
        </div>

        <div class="cm-card p-6 sm:p-10 space-y-8">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#1e222b]">
                <div>
                    <div class="cm-pill-eyebrow mb-2">
                        <span class="cm-dot-pulse"></span>
                        <span>INVOICE RECORD</span>
                    </div>
                    <h1 class="text-2xl sm:text-3xl font-bold text-white">
                        {{ !$invoice->number && config('settings.invoice_proforma', false) ? __('invoices.proforma_invoice', ['id' => $invoice->id]) : __('invoices.invoice', ['id' => $invoice->number]) }}
                    </h1>
                </div>

                <div class="flex flex-col sm:items-end gap-2">
                    @if ($invoice->status == 'paid')
                        <span class="cm-badge cm-badge-green text-sm px-4 py-1.5">{{ strtoupper(__('invoices.paid')) }}</span>
                    @elseif ($invoice->status == 'pending')
                        @if($checkPayment || $invoice->transactions->where('status', \App\Enums\InvoiceTransactionStatus::Processing)->where('created_at', '>=', now()->subDays(1))->count() > 0)
                            <span class="cm-badge cm-badge-amber inline-flex items-center gap-2">
                                {{ __('invoices.payment_processing') }}
                                <x-ri-loader-5-fill class="size-4 animate-spin" />
                            </span>
                        @else
                            <div class="flex items-center gap-3 flex-wrap">
                                <span class="cm-badge cm-badge-amber">
                                    {{ $invoice->transactions->where('status', \App\Enums\InvoiceTransactionStatus::Processing)->count() > 0 ? __('invoices.payment_processing') : __('invoices.payment_pending') }}
                                </span>
                                <x-button.primary wire:click="$set('showPayModal', true)" class="!w-auto px-5 py-2.5" wire:loading.attr="disabled" wire:target="$set('showPayModal')">
                                    <span wire:loading wire:target="pay">{{ __('invoices.transaction_statuses.processing') }}...</span>
                                    <span wire:loading.remove wire:target="pay">{{ __('invoices.pay_now') }}</span>
                                </x-button.primary>
                            </div>
                        @endif
                    @else
                        <span class="cm-badge">{{ strtoupper($invoice->status) }}</span>
                    @endif
                </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                <div class="rounded-xl bg-[#0a0c10] border border-[#1a1f29] p-4">
                    <div class="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">{{ __('invoices.issued_to') }}</div>
                    <div class="font-semibold text-white">{{ $invoice->user_name }}</div>
                    @foreach($invoice->user_properties as $property)
                        <div class="text-xs text-slate-400 mt-0.5">{{ $property }}</div>
                    @endforeach
                </div>

                <div class="rounded-xl bg-[#0a0c10] border border-[#1a1f29] p-4">
                    <div class="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">{{ __('invoices.bill_to') }}</div>
                    <div class="text-xs text-slate-300 leading-relaxed">{!! nl2br(e($invoice->bill_to)) !!}</div>
                </div>

                <div class="rounded-xl bg-[#0a0c10] border border-[#1a1f29] p-4 space-y-1.5 text-xs">
                    <div class="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">Metadata</div>
                    <div class="flex justify-between gap-2">
                        <span class="text-slate-400">{{ !$invoice->number && config('settings.invoice_proforma', false) ? __('invoices.proforma_invoice_date') : __('invoices.invoice_date') }}</span>
                        <span class="text-white font-semibold">{{ $invoice->created_at->format('d M Y') }}</span>
                    </div>
                    @if($invoice->due_at)
                    <div class="flex justify-between gap-2">
                        <span class="text-slate-400">{{ __('invoices.due_date') }}</span>
                        <span class="text-white font-semibold">{{ $invoice->due_at->format('d M Y') }}</span>
                    </div>
                    @endif
                    @if($invoice->number)
                    <div class="flex justify-between gap-2">
                        <span class="text-slate-400">{{ __('invoices.invoice_no') }}</span>
                        <span class="text-white font-mono">{{ $invoice->number }}</span>
                    </div>
                    @endif
                </div>
            </div>

            <div class="overflow-x-auto rounded-xl border border-[#1e222b]">
                <table class="w-full text-sm">
                    <thead class="bg-[#0a0c10] border-b border-[#1e222b] text-[11px] uppercase tracking-wider text-slate-400">
                        <tr>
                            <th class="p-4 text-left font-bold">{{ __('invoices.item') }}</th>
                            <th class="p-4 text-left font-bold">{{ __('invoices.price') }}</th>
                            <th class="p-4 text-left font-bold">{{ __('invoices.quantity') }}</th>
                            <th class="p-4 text-right font-bold">{{ __('invoices.total') }}</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-[#1a1f29]">
                        @foreach ($invoice->items as $item)
                        <tr class="hover:bg-[#141822]/60">
                            <td class="p-4 text-white">
                                @if(in_array($item->reference_type, ['App\Models\Service', 'App\Models\ServiceUpgrade']))
                                    <a href="{{ route('services.show', $item->reference_type == 'App\Models\Service' ? $item->reference_id : $item->reference->service_id) }}" wire:navigate class="text-sky-300 hover:underline font-medium">
                                        {{ $item->description }}
                                    </a>
                                @else
                                    {{ $item->description }}
                                @endif
                                @if($item->reference && $item->reference->label)
                                    <div class="text-xs text-slate-400 mt-0.5">{{ $item->reference->label }}</div>
                                @endif
                            </td>
                            <td class="p-4 text-slate-300 whitespace-nowrap">{{ $item->formattedPrice }}</td>
                            <td class="p-4 text-slate-300 whitespace-nowrap">{{ $item->quantity }}</td>
                            <td class="p-4 text-right font-bold text-white whitespace-nowrap">{{ $item->formattedTotal }}</td>
                        </tr>
                        @endforeach
                    </tbody>
                </table>
            </div>

            <div class="sm:ml-auto sm:w-80 rounded-xl bg-[#0a0c10] border border-[#1e222b] p-4 space-y-2.5 text-sm">
                @if ($invoice->formattedItemsTotal->tax > 0)
                <div class="flex justify-between text-slate-400">
                    <span>{{ __('invoices.subtotal') }}</span>
                    <span class="text-white font-semibold">{{ $invoice->formattedItemsTotal->format($invoice->formattedItemsTotal->subtotal) }}</span>
                </div>
                <div class="flex justify-between text-slate-400">
                    <span>{{ $invoice->tax->name }} ({{ $invoice->tax->rate }}%)</span>
                    <span class="text-white font-semibold">{{ $invoice->formattedItemsTotal->formatted->tax }}</span>
                </div>
                @endif
                @php
                    $adjustmentsTotal = $invoice->adjustmentNotes->filter(fn ($note) => $note->status === \App\Enums\AdjustmentNoteStatus::Active)->sum('amount');
                    $adjustmentsPrice = new App\Classes\Price(['price' => $adjustmentsTotal, 'currency' => $invoice->currency]);
                @endphp
                @if($adjustmentsTotal != 0)
                <div class="flex justify-between text-slate-400">
                    <span>{{ __('invoices.ledger_adjustments') }}</span>
                    <span class="text-white font-semibold">{{ $adjustmentsPrice->format($adjustmentsTotal) }}</span>
                </div>
                @endif
                <div class="flex justify-between items-center pt-2 border-t border-[#1e222b]">
                    <span class="font-bold uppercase text-slate-300 text-xs">{{ __('invoices.total') }}</span>
                    <span class="text-xl font-extrabold text-sky-300">{{ $invoice->formattedTotal }}</span>
                </div>
            </div>

            @if ($invoice->transactions->isNotEmpty())
            @php
                $hasRefunds = $invoice->transactions->contains(fn ($transaction) => $transaction->refunded_amount > 0);
            @endphp
            <div class="pt-4 border-t border-[#1e222b]">
                <h2 class="text-lg font-bold text-white mb-3">{{ __('invoices.transactions') }}</h2>
                <div class="overflow-x-auto rounded-xl border border-[#1e222b]">
                    <table class="w-full text-sm">
                        <thead class="bg-[#0a0c10] border-b border-[#1e222b] text-[11px] uppercase tracking-wider text-slate-400">
                            <tr>
                                <th class="p-3.5 text-left">{{ __('invoices.date') }}</th>
                                <th class="p-3.5 text-left">{{ __('invoices.transaction_id') }}</th>
                                <th class="p-3.5 text-left">{{ __('invoices.gateway') }}</th>
                                <th class="p-3.5 text-left">{{ __('invoices.amount') }}</th>
                                @if($hasRefunds)
                                <th class="p-3.5 text-left">{{ __('invoices.refunded_amount') }}</th>
                                @endif
                                <th class="p-3.5 text-left">{{ __('invoices.status') }}</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-[#1a1f29] text-slate-300">
                            @foreach ($invoice->transactions->sortByDesc('created_at') as $transaction)
                            <tr>
                                <td class="p-3.5 whitespace-nowrap">{{ $transaction->created_at->format('d M Y H:i') }}</td>
                                <td class="p-3.5 whitespace-nowrap font-mono text-xs">{{ $transaction->transaction_id }}</td>
                                <td class="p-3.5 whitespace-nowrap">{{ $transaction->is_credit_transaction ? __('invoices.paid_with_credits') : $transaction->gateway?->name }}</td>
                                <td class="p-3.5 whitespace-nowrap font-semibold text-white">{{ $transaction->formattedAmount }}</td>
                                @if($hasRefunds)
                                <td class="p-3.5 whitespace-nowrap">{{ $transaction->refunded_amount > 0 ? $transaction->formattedRefundedAmount : '-' }}</td>
                                @endif
                                <td class="p-3.5 whitespace-nowrap">
                                    @if($transaction->status == \App\Enums\InvoiceTransactionStatus::Succeeded)
                                        <span class="cm-badge cm-badge-green">{{ __('invoices.transaction_statuses.succeeded') }}</span>
                                    @elseif($transaction->status == \App\Enums\InvoiceTransactionStatus::Processing)
                                        <span class="cm-badge cm-badge-amber inline-flex items-center gap-1">{{ __('invoices.transaction_statuses.processing') }} <x-ri-loader-5-fill class="size-3.5 animate-spin" /></span>
                                    @elseif($transaction->status == \App\Enums\InvoiceTransactionStatus::Failed)
                                        <span class="cm-badge cm-badge-red">{{ __('invoices.transaction_statuses.failed') }}</span>
                                    @endif
                                </td>
                            </tr>
                            @endforeach
                        </tbody>
                    </table>
                </div>
            </div>
            @endif

            @php
                $clientAdjustmentNotes = $invoice->adjustmentNotes;
            @endphp
            @if (config('settings.notes_client_visible', false) && $clientAdjustmentNotes->isNotEmpty())
            <div class="pt-4 border-t border-[#1e222b]">
                <h2 class="text-lg font-bold text-white mb-3">{{ __('invoices.ledger_adjustments') }}</h2>
                <div class="overflow-x-auto rounded-xl border border-[#1e222b]">
                    <table class="w-full text-sm">
                        <thead class="bg-[#0a0c10] border-b border-[#1e222b] text-[11px] uppercase tracking-wider text-slate-400">
                            <tr>
                                <th class="p-3.5 text-left">{{ __('invoices.date') }}</th>
                                <th class="p-3.5 text-left">{{ __('invoices.type') }}</th>
                                <th class="p-3.5 text-left">{{ __('invoices.status') }}</th>
                                <th class="p-3.5 text-left">{{ __('invoices.description') }}</th>
                                <th class="p-3.5 text-left">{{ __('invoices.amount') }}</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-[#1a1f29] text-slate-300">
                            @foreach ($clientAdjustmentNotes as $note)
                            <tr>
                                <td class="p-3.5 whitespace-nowrap">{{ $note->created_at->format('d M Y H:i') }}</td>
                                <td class="p-3.5 whitespace-nowrap">
                                    @if($note->type === \App\Enums\AdjustmentNoteType::Credit->value)
                                        <span class="text-emerald-400 font-semibold">{{ __('invoices.credit_note') }}</span>
                                    @elseif($note->type === \App\Enums\AdjustmentNoteType::Debit->value)
                                        <span class="text-rose-400 font-semibold">{{ __('invoices.debit_note') }}</span>
                                    @endif
                                </td>
                                <td class="p-3.5 whitespace-nowrap">
                                    <span class="{{ $note->status === \App\Enums\AdjustmentNoteStatus::Voided ? 'text-rose-400 line-through' : 'text-emerald-400' }}">
                                        {{ ucfirst($note->status instanceof \App\Enums\AdjustmentNoteStatus ? $note->status->value : $note->status) }}
                                    </span>
                                </td>
                                <td class="p-3.5">{{ $note->description }}</td>
                                <td class="p-3.5 whitespace-nowrap font-semibold">{{ $note->formattedAmount }}</td>
                            </tr>
                            @endforeach
                        </tbody>
                    </table>
                </div>
            </div>
            @endif
        </div>
    </div>
</div>
