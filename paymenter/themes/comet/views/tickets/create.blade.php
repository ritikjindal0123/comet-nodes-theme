<div class="max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
    <div class="mb-4">
        <a href="{{ route('tickets') }}" wire:navigate class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-sky-300 transition">
            <x-ri-arrow-left-line class="size-4" />
            <span>Back to Tickets</span>
        </a>
    </div>

    <div class="cm-card p-6 sm:p-8">
        <h1 class="text-2xl font-bold text-white mb-5">{{ __('ticket.create_ticket') }}</h1>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <x-form.input wire:model="subject" label="{{ __('ticket.subject') }}" name="subject" required />
            @if (count($departments) > 0)
                <x-form.select wire:model="department" label="{{ __('ticket.department') }}" name="department" required>
                    <option value="">{{ __('ticket.select_department') }}</option>
                    @foreach ($departments as $department)
                        <option value="{{ $department }}">{{ $department }}</option>
                    @endforeach
                </x-form.select>
            @endif
            <x-form.select wire:model="priority" label="{{ __('ticket.priority') }}" name="priority" required>
                <option value="">{{ __('ticket.select_priority') }}</option>
                <option value="low" selected>{{ __('ticket.low') }}</option>
                <option value="medium">{{ __('ticket.medium') }}</option>
                <option value="high">{{ __('ticket.high') }}</option>
            </x-form.select>
            <x-form.select wire:model="service" label="{{ __('ticket.service') }}" name="service">
                <option value="">{{ __('ticket.select_service') }}</option>
                @foreach ($services as $product)
                    <option value="{{ $product->id }}">
                        {{ $product->product->name }} ({{ $product->label }}) ({{ ucfirst($product->status) }})
                        @if ($product->expires_at) - {{ $product->expires_at->format('Y-m-d') }} @endif
                    </option>
                @endforeach
            </x-form.select>
        </div>

        <div class="mt-5">
            <form wire:submit.prevent="create" wire:ignore>
                <label for="editor" class="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    {{ __('ticket.reply') }}
                </label>
                <textarea id="editor" placeholder="{{ __('ticket.initial_message') }}"></textarea>

                <label for="attachments" class="block text-xs font-semibold uppercase tracking-wider text-slate-400 mt-4 mb-2">
                    {{ __('ticket.attachments') }}
                </label>
                <div x-data="{
                        drop: false,
                        selectedFiles: [],
                        handleDrop(event) {
                            this.drop = false;
                            if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
                                this.selectedFiles = Array.from(event.dataTransfer.files);
                                this.$refs.fileInput.files = event.dataTransfer.files;
                                this.$refs.fileInput.dispatchEvent(new Event('change'));
                            }
                        },
                        init() {
                            this.$watch('$wire.attachments', (value) => {
                                if (value.length == 0) this.selectedFiles = [];
                            });
                        }
                    }">
                    <div class="flex justify-center rounded-xl bg-[#0a0c10] border border-dashed border-[#262d3d] px-6 py-4"
                        @dragover.prevent="drop = true" @dragleave.prevent="drop = false"
                        @drop.prevent="handleDrop($event)" :class="{'border-sky-400 bg-sky-400/5': drop}">
                        <div class="text-center">
                            <template x-if="selectedFiles.length === 0">
                                <div>
                                    <div class="flex text-sm text-slate-300 justify-center">
                                        <label for="attachments" class="relative cursor-pointer font-semibold text-sky-300 hover:text-sky-200">
                                            <span>{{ __('ticket.upload_attachments') }}</span>
                                        </label>
                                        <p class="pl-1 text-slate-400">{{ __('ticket.or_drag_and_drop') }}</p>
                                    </div>
                                    <p class="text-xs text-slate-500 mt-1">{{ __('ticket.files_max') }}</p>
                                </div>
                            </template>
                            <div x-show="selectedFiles.length > 0">
                                <h4 class="text-xs font-semibold text-slate-300 mb-1.5">{{ __('ticket.selected_files') }}:</h4>
                                <div class="flex flex-wrap items-center justify-center gap-2">
                                    <template x-for="file in selectedFiles" :key="file.name">
                                        <div class="text-xs rounded-lg bg-[#161b24] border border-[#232936] text-slate-200 flex items-center gap-2 px-2.5 py-1">
                                            <span x-text="file.name"></span>
                                            <button type="button" class="text-rose-400 hover:text-rose-300 font-bold" @click="selectedFiles = selectedFiles.filter(f => f !== file)">&times;</button>
                                        </div>
                                    </template>
                                </div>
                            </div>
                        </div>
                    </div>
                    <input id="attachments" type="file" multiple name="attachments[]" class="sr-only"
                        wire:model.live="attachments" x-ref="fileInput"
                        @change="selectedFiles = Array.from($event.target.files)" />
                </div>

                <div class="flex justify-end mt-5">
                    <x-button.primary class="!w-auto px-6 py-2.5" type="submit">
                        {{ __('ticket.create') }}
                    </x-button.primary>
                </div>
            </form>
            @foreach (['message', 'attachments', 'attachments.*'] as $field)
                @error($field)
                <p class="text-xs text-rose-400 mt-2">{{ $message }}</p>
                @enderror
            @endforeach
            <x-easymde-editor />
        </div>
    </div>
</div>
