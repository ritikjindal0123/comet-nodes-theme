<x-modal :title="config('settings.invoice_proforma', false) ? __('invoices.payment_for_proforma_invoice', ['id' => $invoice->id]) : __('invoices.payment_for_invoice', ['number' => $invoice->number])" open>
    <x-slot name="closeTrigger">
        <div class="flex items-center gap-3">
            <span class="text-xs font-bold text-sky-300 bg-sky-400/10 border border-sky-400/25 px-3 py-1 rounded-full">
                {{ __('invoices.amount_due', ['amount' => $invoice->formattedRemaining]) }}
            </span>
            <button type="button" wire:confirm="Are you sure?" wire:click="exitPay" @click="open = false"
                class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#171b24] transition">
                <x-ri-close-fill class="size-5" />
            </button>
        </div>
    </x-slot>

    @if ($this->pay)
        <div class="mt-4">{{ $this->pay }}</div>
    @else
        @include('invoices.partials.payment-options')
    @endif
</x-modal>
