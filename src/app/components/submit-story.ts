import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { StoryService, Story } from '../services/story.service';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-submit-story',
  imports: [ReactiveFormsModule],
  template: `
    @if (storyService.isSubmitModalOpen()) {
      <div class="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-sm flex justify-center p-4 sm:p-6 animate-fade-in">
        <div class="bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden border border-stone-200 flex flex-col my-auto">
          
          <!-- Header -->
          <div class="bg-stone-900 text-white px-6 py-4 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="material-icons text-amber-400">edit_note</span>
              <h3 class="text-base font-serif font-bold">Submit a Local Story or News Tip</h3>
            </div>
            <button 
              type="button"
              (click)="closeModal()"
              class="text-stone-400 hover:text-white p-1 rounded-lg"
            >
              <span class="material-icons text-xl">close</span>
            </button>
          </div>

          <!-- Form -->
          <form [formGroup]="submitForm" (ngSubmit)="onSubmit()" class="p-6 space-y-4">
            <p class="text-xs text-stone-600 leading-relaxed">
              Have news, an event, or community story to share from Ga-Sekororo? Submit your tip directly to our editorial desk.
            </p>

            <div class="space-y-1">
              <label for="submit-author" class="text-xs font-semibold uppercase tracking-wider text-stone-700 font-sans">Your Name</label>
              <input 
                id="submit-author"
                type="text" 
                formControlName="author"
                placeholder="E.g. Sello Makgoba" 
                class="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
              />
            </div>

            <div class="space-y-1">
              <label for="submit-category" class="text-xs font-semibold uppercase tracking-wider text-stone-700 font-sans">Category</label>
              <select 
                id="submit-category"
                formControlName="category"
                class="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900 bg-white"
              >
                <option value="News">News</option>
                <option value="Culture">Culture</option>
                <option value="Entertainment">Entertainment</option>
                <option value="Business">Business</option>
                <option value="Community">Community</option>
                <option value="Sports">Sports</option>
              </select>
            </div>

            <div class="space-y-1">
              <label for="submit-title" class="text-xs font-semibold uppercase tracking-wider text-stone-700 font-sans">Headline</label>
              <input 
                id="submit-title"
                type="text" 
                formControlName="title"
                placeholder="Brief headline of the story..." 
                class="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
              />
            </div>

            <div class="space-y-1">
              <label for="submit-image" class="text-xs font-semibold uppercase tracking-wider text-stone-700 font-sans">Attach Photo (Optional)</label>
              <div class="flex items-center gap-3">
                <label class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg cursor-pointer transition-colors">
                  <span class="material-icons text-sm">cloud_upload</span>
                  <span>{{ isUploading() ? 'Uploading…' : 'Upload Photo' }}</span>
                  <input
                    id="submit-image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    class="hidden"
                    [disabled]="isUploading()"
                    (change)="onFileSelected($event)"
                  />
                </label>
                @if (uploadedImageUrl()) {
                  <span class="text-xs text-emerald-700 font-medium truncate">Photo attached</span>
                }
              </div>
              @if (uploadError()) {
                <p class="text-xs text-red-600">{{ uploadError() }}</p>
              }
            </div>

            <div class="space-y-1">
              <label for="submit-content" class="text-xs font-semibold uppercase tracking-wider text-stone-700 font-sans">Story Details</label>
              <textarea 
                id="submit-content"
                formControlName="content"
                rows="4"
                placeholder="Provide full details, location, and dates..." 
                class="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
              ></textarea>
            </div>

            @if (successNotice()) {
              <div class="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs">
                {{ successNotice() }}
              </div>
            }

            <div class="pt-2 flex justify-end gap-3">
              <button 
                type="button"
                (click)="closeModal()"
                class="px-4 py-2 text-xs font-medium text-stone-600 hover:text-stone-900"
              >
                Cancel
              </button>
              <button 
                type="submit"
                [disabled]="submitForm.invalid || isUploading()"
                class="px-5 py-2 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition-colors"
              >
                Submit to Editorial Desk
              </button>
            </div>
          </form>

        </div>
      </div>
    }
  `
})
export class SubmitStory {
  storyService = inject(StoryService);
  fb = inject(FormBuilder);

  isUploading = signal(false);
  uploadedImageUrl = signal<string | null>(null);
  uploadError = signal<string | null>(null);
  successNotice = signal<string | null>(null);

  submitForm: FormGroup = this.fb.group({
    author: ['', Validators.required],
    category: ['News', Validators.required],
    title: ['', Validators.required],
    content: ['', Validators.required]
  });

  async onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.isUploading.set(true);
    this.uploadError.set(null);

    const res = await this.storyService.uploadMedia(file, 'stories');
    this.isUploading.set(false);

    if (res.url) {
      this.uploadedImageUrl.set(res.url);
    } else {
      this.uploadError.set(res.error || 'Could not upload image.');
    }
    input.value = '';
  }

  onSubmit() {
    if (this.submitForm.invalid || this.isUploading()) return;

    const val = this.submitForm.value;
    const cat = val.category || 'News';
    const newStory: Story = {
      id: 'sub_' + Date.now(),
      title: val.title,
      excerpt: val.content.substring(0, 120) + '...',
      content: val.content,
      category: cat,
      categories: [cat, 'Community'],
      author: val.author,
      date: 'Today',
      readTime: '3 min read',
      imageUrl: this.uploadedImageUrl() || '/src/assets/images/hero_sekororo_valley_1790237855080.jpg',
      views: 1,
      likes: 2,
      comments: []
    };

    this.storyService.submitNewStory(newStory);
    this.submitForm.reset({ category: 'News' });
    this.uploadedImageUrl.set(null);
    this.uploadError.set(null);
    this.successNotice.set('Story submitted and published!');
    setTimeout(() => {
      this.successNotice.set(null);
      this.storyService.isSubmitModalOpen.set(false);
    }, 900);
  }

  closeModal() {
    this.uploadError.set(null);
    this.successNotice.set(null);
    this.storyService.isSubmitModalOpen.set(false);
  }
}
