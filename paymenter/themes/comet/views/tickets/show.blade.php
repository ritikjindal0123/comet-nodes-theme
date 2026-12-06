<div class="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
    <div class="mb-4">
        <a href="{{ route('tickets') }}" wire:navigate class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-sky-300 transition">
            <x-ri-arrow-left-line class="size-4" />
            <span>Back to Tickets</span>
        </a>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        <div class="lg:col-span-3 cm-card p-5 sm:p-6 space-y-5">
            <div class="pb-4 border-b border-[#1e222b] flex items-center justify-between flex-wrap gap-3">
                <h1 class="text-xl sm:text-2xl font-bold text-white">{{ __('ticket.ticket_header', ['id' => $ticket->id, 'subject' => $ticket->subject]) }}</h1>
                <span class="cm-badge @if ($ticket->status == 'open') cm-badge-green @elseif($ticket->status == 'closed') cm-badge-red @else cm-badge-cyan @endif">
                    {{ ucfirst($ticket->status) }}
                </span>
            </div>

            <div class="flex flex-col gap-4 max-h-[58vh] overflow-y-auto pr-1" wire:poll.10s>
                @foreach ($ticket->messages()->with('user')->get() as $index => $message)
                @php $isOwner = $message->user_id === $ticket->user_id; @endphp
                <div class="p-4 rounded-2xl border max-w-[88%] {{ $isOwner ? 'ml-auto bg-[#141a24] border-sky-400/25' : 'mr-auto bg-[#0c0e13] border-[#1e222b]' }}"
                    @if ($loop->last) x-data x-init="$nextTick(() => $el.scrollIntoView({ block: 'end' }))" @endif>
                    <div class="flex items-center gap-3 mb-2">
                        <img src="{{ $message->user->avatar }}" class="size-8 rounded-full border border-[#232936]" alt="{{ $message->user->name }}" />
                        <div>
                            <div class="text-sm font-bold text-white">{{ $message->user->name }}</div>
                            <div class="text-[11px] text-slate-400">{{ $message->created_at->diffForHumans() }}</div>
                        </div>
                    </div>
                    <div class="prose dark:prose-invert prose-sm break-words max-w-full text-slate-200">
                        {!! Str::markdown($message->message, [
                            'html_input' => 'escape',
                            'allow_unsafe_links' => false,
                            'renderer' => ['soft_break' => "<br>"]
                        ]) !!}
                    </div>
                    @if($message->attachments->count())
                    <div class="flex flex-wrap gap-2 mt-3">
                        @foreach($message->attachments as $attachment)
                        <a href="{{ route('tickets.attachments.show', $attachment) }}" class="text-xs rounded-lg bg-[#161b24] border border-[#232936] text-sky-300 px-2.5 py-1.5 inline-flex items-center gap-1.5">
                            @if($attachment->canPreview())
                                <img src="{{ route('tickets.attachments.show', $attachment) }}" alt="{{ $attachment->filename }}" class="max-h-40 rounded" />
                            @else
                                <x-ri-attachment-2 class="size-3.5" />
                                <span>{{ $attachment->filename }}</span>
                            @endif
                        </a>
                        @endforeach
                    </div>
                    @endif
                </div>
                @endforeach
            </div>

            <div class="pt-4 border-t border-[#1e222b]">
                <form wire:submit.prevent="save">
                    <label for="editor" class="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                        {{ __('ticket.reply') }}
                    </label>
                    <div wire:ignore>
                        <textarea id="editor"></textarea>
                    </div>

                    <label for="attachments" class="block text-xs font-semibold uppercase tracking-wider text-slate-400 mt-4 mb-2">
                        {{ __('ticket.attachments') }}
                    </label>
                    <div x-data="{
                            drop: false, selectedFiles: [], progress: 0, uploading: false,
                            handleDrop(event) {
                                this.drop = false;
                                if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
                                    this.selectedFiles = Array.from(event.dataTransfer.files);
                                    this.$refs.fileInput.files = event.dataTransfer.files;
                                    this.$refs.fileInput.dispatchEvent(new Event('change'));
                                }
                            },
                            init() {
                                this.$watch('$wire.attachments', (value) => { if (value.length == 0) this.selectedFiles = []; });
                            }
                        }"
                        x-on:livewire-upload-start="uploading = true"
                        x-on:livewire-upload-finish="uploading = false; progress = 0;"
                        x-on:livewire-upload-progress="progress = $event.detail.progress"
                        x-on:livewire-upload-error="uploading = false; selectedFiles = []; progress = 0"
                        x-on:livewire-upload-cancel="uploading = false; progress = 0;">
                        <div class="flex justify-center rounded-xl bg-[#0a0c10] border border-dashed border-[#262d3d] px-6 py-3"
                            @dragover.prevent="drop = true" @dragleave.prevent="drop = false"
                            @drop.prevent="handleDrop($event)" :class="{'border-sky-400 bg-sky-400/5': drop}">
                            <div x-show="uploading" class="w-full text-center">
                                <div class="mb-2 text-xs font-medium text-slate-300">{{ __('ticket.uploading_files') }}... (<span x-text="progress"></span>%)</div>
                                <div class="w-full bg-[#161b24] rounded-full h-2">
                                    <div class="bg-[#7dd3fc] h-2 rounded-full" :style="{ width: `${progress}%` }"></div>
                                </div>
                            </div>
                            <template x-if="selectedFiles.length === 0 && !uploading">
                                <div class="text-center">
                                    <div class="flex text-sm text-slate-300 justify-center">
                                        <label for="attachments" class="relative cursor-pointer font-semibold text-sky-300 hover:text-sky-200">
                                            <span>{{ __('ticket.upload_attachments') }}</span>
                                        </label>
                                        <p class="pl-1 text-slate-400">{{ __('ticket.or_drag_and_drop') }}</p>
                                    </div>
                                    <p class="text-xs text-slate-500 mt-0.5">{{ __('ticket.files_max') }}</p>
                                </div>
                            </template>
                            <div x-show="selectedFiles.length > 0 && !uploading">
                                <h4 class="text-xs font-semibold text-slate-300 mb-1.5">{{ __('ticket.selected_files') }}:</h4>
                                <div class="flex flex-wrap items-center justify-center gap-2">
                                    <template x-for="file in selectedFiles" :key="file.name">
                                        <div class="text-xs rounded-lg bg-[#161b24] border border-[#232936] text-slate-200 flex items-center gap-2 px-2.5 py-1">
                                            <span x-text="file.name"></span>
                                            <button type="button" class="text-rose-400 hover:text-rose-300 font-bold" @click="selectedFiles = selectedFiles.filter(f => f !== file); $refs.fileInput.value = ''">&times;</button>
                                        </div>
                                    </template>
                                </div>
                            </div>
                        </div>
                        <input id="attachments" type="file" multiple name="attachments[]" class="sr-only"
                            wire:model.live="attachments" x-ref="fileInput"
                            @change="selectedFiles = Array.from($event.target.files)" />
                    </div>

                    @error('message') <p class="text-xs text-rose-400 mt-1.5">{{ $message }}</p> @enderror
                    @error('attachments') <p class="text-xs text-rose-400 mt-1.5">{{ $message }}</p> @enderror
                    @error('attachments.*') <p class="text-xs text-rose-400 mt-1.5">{{ $message }}</p> @enderror

                    <div class="mt-4 flex flex-col sm:flex-row gap-2 justify-end">
                        @if (!config('settings.ticket_client_closing_disabled', false) && $ticket->status !== 'closed')
                            <button type="button" class="cm-btn-danger px-4 py-2.5 text-xs order-2 sm:order-1"
                                x-on:click.prevent="$store.confirmation.confirm({
                                    title: '{{ __('ticket.close_ticket') }}',
                                    message: '{{ __('ticket.close_ticket_confirmation') }}',
                                    confirmText: '{{ __('common.confirm') }}',
                                    cancelText: '{{ __('common.cancel') }}',
                                    callback: () => $wire.closeTicket()
                                })">
                                {{ __('ticket.close_ticket') }}
                            </button>
                        @endif
                        <x-button.primary type="submit" class="sm:!w-auto px-6 py-2.5 order-1 sm:order-2" wire:target="save,attachments" wire:loading.attr="disabled">
                            {{ __('ticket.reply') }}
                        </x-button.primary>
                    </div>
                </form>
                <x-easymde-editor />
            </div>
        </div>

        <aside class="cm-card p-5 space-y-3 order-first lg:order-last">
            <h2 class="text-sm font-bold uppercase tracking-wider text-slate-400 pb-2 border-b border-[#1e222b]">
                {{ __('ticket.ticket_details') }}
            </h2>
            <div class="space-y-3 text-xs">
                <div>
                    <div class="text-slate-500 uppercase font-semibold text-[10px]">{{ __('ticket.subject') }}</div>
                    <div class="text-white font-semibold mt-0.5">{{ $ticket->subject }}</div>
                </div>
                <div>
                    <div class="text-slate-500 uppercase font-semibold text-[10px]">{{ __('ticket.status') }}</div>
                    <div class="text-white font-semibold mt-0.5">{{ ucfirst($ticket->status) }}</div>
                </div>
                <div>
                    <div class="text-slate-500 uppercase font-semibold text-[10px]">{{ __('ticket.priority') }}</div>
                    <div class="text-white font-semibold mt-0.5">{{ ucfirst($ticket->priority) }}</div>
                </div>
                <div>
                    <div class="text-slate-500 uppercase font-semibold text-[10px]">{{ __('ticket.created_at') }}</div>
                    <div class="text-white font-semibold mt-0.5">{{ $ticket->created_at->diffForHumans() }}</div>
                </div>
                @if ($ticket->department)
                <div>
                    <div class="text-slate-500 uppercase font-semibold text-[10px]">{{ __('ticket.department') }}</div>
                    <div class="text-white font-semibold mt-0.5">{{ $ticket->department }}</div>
                </div>
                @endif
            </div>
        </aside>
    </div>
</div>
