import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { StoryService, Story } from '../services/story.service';
import { FormsModule } from '@angular/forms';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-story-detail',
  standalone: true,
  imports: [FormsModule],
  template: `
    @if (storyService.activeStoryModal(); as story) {
      <div
        class="fixed inset-0 z-50 overflow-y-auto bg-stone-900/70 backdrop-blur-sm flex justify-center p-4 sm:p-6 animate-fade-in"
        tabindex="0"
        (click)="closeModal()"
        (keydown.escape)="closeModal()"
      >
        <div
          class="bg-[#FBF9F5] w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden border border-stone-200 flex flex-col my-auto max-h-[90vh]"
          tabindex="-1"
          (click)="$event.stopPropagation()"
          (keydown)="$event.stopPropagation()"
        >
          
          <!-- Modal Header Bar -->
          <div class="bg-stone-900 text-white px-6 py-4 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <span class="px-2.5 py-1 rounded bg-amber-600 text-white text-[10px] font-semibold uppercase tracking-wider">
                {{ story.category }}
              </span>
              <span class="text-xs text-stone-300 font-sans hidden sm:inline">Ga-Sekororo Dispatch</span>
            </div>

            <div class="flex items-center gap-2">
              <!-- Realistic Voice Read Aloud Button -->
              <button 
                type="button"
                (click)="readAloud(story)"
                [class]="isSpeaking ? 'flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 text-white rounded-lg text-xs font-semibold animate-pulse shadow-sm' : 'flex items-center gap-1.5 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg text-xs font-semibold transition-colors shadow-sm'"
                title="Listen to realistic voice narration"
              >
                <span class="material-icons text-sm">{{ isSpeaking ? 'volume_up' : 'headphones' }}</span>
                <span>{{ isSpeaking ? 'Stop Audio' : 'Listen (HQ Voice)' }}</span>
              </button>

              <button 
                type="button"
                (click)="copyLink(story)"
                class="flex items-center gap-1 px-2.5 py-1.5 text-stone-300 hover:text-white hover:bg-stone-800 rounded-lg text-xs font-sans transition-colors"
                title="Copy story link"
              >
                <span class="material-icons text-base">{{ linkCopied() ? 'check' : 'link' }}</span>
                @if (linkCopied()) {
                  <span class="hidden sm:inline text-emerald-400 font-medium">Copied</span>
                }
              </button>

              <button 
                type="button"
                (click)="closeModal()"
                class="p-1.5 text-stone-400 hover:text-white rounded-lg transition-colors"
                title="Close"
              >
                <span class="material-icons text-base">close</span>
              </button>
            </div>
          </div>

          @if (ttsNotice()) {
            <div class="bg-amber-50 border-b border-amber-200 px-6 py-2 text-xs text-amber-900 font-sans">
              {{ ttsNotice() }}
            </div>
          }

          <!-- Modal Scrollable Body -->
          <div class="p-6 sm:p-10 overflow-y-auto space-y-8">
            
            <!-- Headline & Byline -->
            <div class="space-y-4 border-b border-stone-200 pb-6">
              <h1 class="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-stone-900 leading-tight">
                {{ story.title }}
              </h1>

              <div class="flex flex-wrap items-center justify-between gap-4 text-xs text-stone-500 font-sans">
                <div class="flex items-center gap-3">
                  <div class="w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center font-serif font-bold text-xs">
                    {{ story.author.charAt(0) }}
                  </div>
                  <div>
                    <span class="font-semibold text-stone-900 block">By {{ story.author }}</span>
                    <span>Published on {{ story.date }}</span>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-3 sm:gap-4">
                  <span>{{ story.readTime }}</span>
                  <span>·</span>
                  <span>{{ story.views }} views</span>
                  <button 
                    type="button"
                    (click)="storyService.likeStory(story.id)"
                    class="flex items-center gap-1 text-amber-800 hover:text-amber-900 font-semibold"
                  >
                    <span class="material-icons text-sm">thumb_up</span>
                    <span>{{ story.likes }}</span>
                  </button>
                </div>
              </div>

              <!-- Social Media Share Strip -->
              <div class="pt-2 flex flex-wrap items-center gap-2.5">
                <span class="text-[11px] uppercase tracking-wider font-sans font-semibold text-stone-500 mr-1">Share story:</span>

                <a
                  [href]="getWhatsAppShareUrl(story)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#168A43] hover:bg-[#127337] text-white text-xs font-sans font-semibold transition-colors shadow-xs"
                  aria-label="Share this story on WhatsApp"
                >
                  <svg class="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.47 0 .1 5.37.1 11.96c0 2.11.55 4.17 1.6 5.99L0 24l6.22-1.63a11.9 11.9 0 0 0 5.83 1.49h.01c6.59 0 11.96-5.37 11.96-11.96 0-3.19-1.24-6.19-3.5-8.42ZM12.06 21.84h-.01a9.87 9.87 0 0 1-5.04-1.38l-.36-.21-3.69.97.99-3.6-.24-.37a9.84 9.84 0 0 1-1.51-5.29c0-5.46 4.44-9.9 9.9-9.9 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.9 7c0 5.46-4.44 9.88-9.94 9.88Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.06 2.88 1.21 3.08.15.2 2.09 3.19 5.06 4.47.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z"/>
                  </svg>
                  <span>WhatsApp</span>
                </a>

                <a
                  [href]="getFacebookShareUrl(story)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1877F2] hover:bg-[#1465D1] text-white text-xs font-sans font-semibold transition-colors shadow-xs"
                  aria-label="Share this story on Facebook"
                >
                  <svg class="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.41 0 12.07c0 6.02 4.39 11.01 10.13 11.93v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.96h-1.51c-1.49 0-1.95.93-1.95 1.88v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.08 24 18.09 24 12.07Z"/>
                  </svg>
                  <span>Facebook</span>
                </a>

                <button
                  type="button"
                  (click)="copyLink(story)"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 text-xs font-sans font-semibold transition-colors"
                >
                  <span class="material-icons text-sm">{{ linkCopied() ? 'check' : 'content_copy' }}</span>
                  <span>{{ linkCopied() ? 'Link Copied' : 'Copy Link' }}</span>
                </button>
              </div>
            </div>

            <!-- Featured Image -->
            <div class="h-80 sm:h-96 rounded-xl overflow-hidden bg-stone-100 shadow-sm relative">
              <img 
                [src]="story.imageUrl" 
                [alt]="story.title"
                class="w-full h-full object-cover"
                referrerpolicy="no-referrer"
              />
              @if (isSpeaking) {
                <div class="absolute bottom-4 left-4 right-4 bg-stone-900/90 backdrop-blur-md p-3 rounded-xl text-white flex items-center gap-3 animate-fade-in shadow-xl">
                  <div class="flex items-center gap-1">
                    <span class="w-1 h-4 bg-amber-500 animate-bounce"></span>
                    <span class="w-1 h-6 bg-amber-500 animate-bounce delay-75"></span>
                    <span class="w-1 h-3 bg-amber-500 animate-bounce delay-150"></span>
                    <span class="w-1 h-5 bg-amber-500 animate-bounce delay-200"></span>
                  </div>
                  <span class="text-xs font-sans tracking-wide">High-Quality Realistic Voice Narration Active...</span>
                </div>
              }
            </div>

            <!-- Content Paragraphs -->
            <div class="space-y-6 text-stone-800 font-serif text-base sm:text-lg leading-relaxed">
              <p class="font-semibold text-stone-900 text-lg sm:text-xl">
                {{ story.excerpt }}
              </p>

              @for (paragraph of formatContent(story.content); track paragraph) {
                <p>{{ paragraph }}</p>
              }
            </div>

            <!-- Comments & Community Discussion Section -->
            <div class="border-t border-stone-200 pt-8 space-y-6">
              <div class="flex items-center justify-between">
                <h3 class="text-lg font-serif font-bold text-stone-900">
                  Community Discussion ({{ story.comments.length }})
                </h3>
              </div>

              <!-- Add Comment Form -->
              <div class="bg-white p-5 rounded-xl border border-stone-200 space-y-4 shadow-sm">
                <h4 class="text-xs uppercase tracking-widest font-sans font-semibold text-stone-700">Share your thoughts</h4>
                
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input 
                    type="text"
                    [(ngModel)]="commentAuthor"
                    placeholder="Your Name (E.g. Sello Makgoba)"
                    class="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900 font-sans"
                  />
                </div>

                <textarea 
                  [(ngModel)]="commentText"
                  rows="3"
                  placeholder="Write your comment or local perspective..."
                  class="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900 font-sans"
                ></textarea>

                <div class="flex justify-end">
                  <button 
                    type="button"
                    (click)="submitComment(story.id)"
                    [disabled]="!commentText.trim()"
                    class="px-5 py-2 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white rounded-lg text-xs font-semibold font-sans transition-colors shadow-sm"
                  >
                    Post Comment
                  </button>
                </div>
              </div>

              <!-- Comments List -->
              <div class="space-y-4">
                @for (comment of story.comments; track comment.id) {
                  <div class="bg-white p-4 rounded-xl border border-stone-200 space-y-1 shadow-sm">
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-semibold text-stone-900 font-sans">{{ comment.author }}</span>
                      <span class="text-[10px] text-stone-400 font-sans">{{ comment.date }}</span>
                    </div>
                    <p class="text-xs text-stone-700 font-sans leading-relaxed">{{ comment.text }}</p>
                  </div>
                } @empty {
                  <p class="text-xs text-stone-500 italic font-sans">No comments yet. Be the first to share your voice!</p>
                }
              </div>
            </div>

          </div>
        </div>
      </div>
    }
  `
})
export class StoryDetail {
  storyService = inject(StoryService);
  commentAuthor = '';
  commentText = '';
  isSpeaking = false;
  linkCopied = signal(false);
  ttsNotice = signal('');
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private copyTimer: ReturnType<typeof setTimeout> | null = null;

  formatContent(content: string): string[] {
    return content.split('\n\n').filter(p => p.trim().length > 0);
  }

  closeModal() {
    this.stopSpeech();
    this.ttsNotice.set('');
    this.linkCopied.set(false);
    this.storyService.activeStoryModal.set(null);
  }

  submitComment(storyId: string) {
    if (!this.commentText.trim()) return;
    this.storyService.addComment(storyId, this.commentAuthor, this.commentText);
    this.commentText = '';
    this.commentAuthor = '';
  }

  getShareUrl(story: Story): string {
    if (typeof window === 'undefined') {
      return `https://gasekororo.local/?story=${encodeURIComponent(story.id)}`;
    }
    const url = new URL(window.location.href);
    url.searchParams.set('story', story.id);
    return url.toString();
  }

  getWhatsAppShareUrl(story: Story): string {
    const shareUrl = this.getShareUrl(story);
    const message = `${story.title} — Read on Ga Sekororo Local Stories: ${shareUrl}`;
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  }

  getFacebookShareUrl(story: Story): string {
    const shareUrl = this.getShareUrl(story);
    return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(story.title)}`;
  }

  async copyLink(story: Story) {
    const shareUrl = this.getShareUrl(story);
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl).catch(() => undefined);
    }
    this.linkCopied.set(true);
    if (this.copyTimer) {
      clearTimeout(this.copyTimer);
    }
    this.copyTimer = setTimeout(() => {
      this.linkCopied.set(false);
    }, 2500);
  }

  readAloud(story: Story) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.ttsNotice.set('Voice narration is not supported in this browser.');
      return;
    }

    this.ttsNotice.set('');
    if (this.isSpeaking) {
      this.stopSpeech();
      return;
    }

    const textToRead = `${story.title}. By ${story.author}. ${story.excerpt}. ${story.content}`;
    const utterance = new SpeechSynthesisUtterance(textToRead);
    
    // Configure for realistic news reading cadence
    utterance.rate = 0.98;
    utterance.pitch = 0.96;
    utterance.volume = 1.0;

    // Pick best available English voice (e.g. Google UK English Female / Natural)
    const voices = window.speechSynthesis.getVoices();
    const naturalVoice = voices.find(v => v.lang.startsWith('en') && (v.name.includes('Google') || v.name.includes('Natural') || v.name.includes('UK English') || v.name.includes('Samantha')));
    if (naturalVoice) {
      utterance.voice = naturalVoice;
    }

    utterance.onend = () => {
      this.isSpeaking = false;
    };

    utterance.onerror = () => {
      this.isSpeaking = false;
    };

    this.currentUtterance = utterance;
    this.isSpeaking = true;
    window.speechSynthesis.speak(utterance);
  }

  stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.isSpeaking = false;
  }
}
