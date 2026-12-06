<div>
    <x-dropdown width="w-80 sm:w-96" :showArrow="false">
        <x-slot:trigger>
            <div class="relative w-9 h-9 flex items-center justify-center rounded-xl border border-[#1e222b] bg-[#141821] text-slate-200 hover:border-sky-400/50 cursor-pointer transition"
                 x-data="{ hasNew: false }"
                 x-on:new-notification.window="hasNew = true"
                 @click="hasNew = false">
                <x-ri-notification-3-fill class="size-4" ::class="{'animate-wiggle': hasNew}" />
                @php $unreadCount = $this->notifications->where('read_at', null)->count(); @endphp
                @if($unreadCount > 0)
                <span class="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 inline-flex items-center justify-center text-[10px] font-bold leading-none text-white bg-rose-500 rounded-full ring-2 ring-[#0c0e12]">
                    {{ $unreadCount }}
                </span>
                @endif
            </div>
        </x-slot:trigger>
        <x-slot:content>
            <div class="cm-notif-panel w-full max-h-96 overflow-y-auto">
                @if ($this->notifications->isEmpty())
                <div class="p-5 text-center text-sm text-slate-400">
                    {{ __('account.notifications.no_new_notifications') }}
                </div>
                @else
                @foreach ($this->notifications as $notification)
                <div wire:click="goToNotification({{ $notification->id }})"
                     class="px-4 py-3 hover:bg-[#171b25] cursor-pointer transition @if (!$loop->last) border-b border-[#1e222b] @endif">
                    <div class="flex items-start gap-3">
                        <span class="mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 {{ $notification->read_at ? 'bg-slate-800 text-slate-400' : 'bg-sky-400/15 text-sky-400' }}">
                            <x-ri-notification-3-fill class="size-3.5" />
                        </span>
                        <div class="flex-1 min-w-0">
                            <div class="text-sm font-semibold text-white">{{ $notification->title }}</div>
                            <div class="text-xs text-slate-400 mt-0.5 leading-relaxed">{{ $notification->body }}</div>
                            <div class="flex items-center justify-between mt-2 text-[11px] text-slate-500">
                                <span>{{ $notification->created_at->diffForHumans() }}</span>
                                <button wire:click.stop="markAsRead({{ $notification->id }})" class="text-sky-300 hover:text-sky-200 font-medium cursor-pointer" type="button">
                                    {{ __('account.notifications.mark_as_read') }}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                @endforeach
                @endif
            </div>
        </x-slot:content>
    </x-dropdown>
</div>
