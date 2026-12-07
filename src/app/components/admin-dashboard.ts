import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { StoryService, Story, GalleryItem } from '../services/story.service';
import { FormsModule } from '@angular/forms';

type AdminTab = 'publish' | 'media' | 'moderation' | 'content';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-admin-dashboard',
  imports: [FormsModule],
  template: `
    @if (storyService.isAdminOpen()) {
      <div class="fixed inset-0 z-50 overflow-y-auto bg-stone-900/70 backdrop-blur-sm flex justify-center p-4 sm:p-6 animate-fade-in">
        <div class="bg-[#FBF9F5] w-full max-w-5xl rounded-2xl shadow-2xl overflow-hidden border border-stone-200 flex flex-col my-auto max-h-[92vh]">
          
          <!-- Header -->
          <div class="bg-stone-900 text-white px-6 py-4 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="material-icons text-amber-400">admin_panel_settings</span>
              <div>
                <h3 class="text-base font-serif font-bold leading-tight">Editorial & Admin Control Center</h3>
                <p class="text-[11px] text-stone-400 font-sans">Publish news, upload media files to Supabase, and moderate stories</p>
              </div>
            </div>
            <button type="button" (click)="closeAdmin()" class="text-stone-400 hover:text-white p-1 rounded-lg" aria-label="Close admin panel">
              <span class="material-icons">close</span>
            </button>
          </div>

          <!-- Navigation Tabs -->
          <div class="bg-white border-b border-stone-200 px-6 flex gap-6 overflow-x-auto scrollbar-none">
            <button 
              type="button"
              (click)="activeTab.set('publish')"
              [class]="activeTab() === 'publish' ? 'py-3 text-xs font-semibold text-stone-900 border-b-2 border-stone-900 whitespace-nowrap' : 'py-3 text-xs font-medium text-stone-500 hover:text-stone-900 whitespace-nowrap'"
            >
              Publish News
            </button>
            <button 
              type="button"
              (click)="activeTab.set('media')"
              [class]="activeTab() === 'media' ? 'py-3 text-xs font-semibold text-stone-900 border-b-2 border-stone-900 whitespace-nowrap' : 'py-3 text-xs font-medium text-stone-500 hover:text-stone-900 whitespace-nowrap'"
            >
              Upload Files & Gallery ({{ storyService.gallery().length }})
            </button>
            <button 
              type="button"
              (click)="activeTab.set('moderation')"
              [class]="activeTab() === 'moderation' ? 'py-3 text-xs font-semibold text-stone-900 border-b-2 border-stone-900 whitespace-nowrap' : 'py-3 text-xs font-medium text-stone-500 hover:text-stone-900 whitespace-nowrap'"
            >
              Moderation Queue ({{ pendingCount() }})
            </button>
            <button 
              type="button"
              (click)="activeTab.set('content')"
              [class]="activeTab() === 'content' ? 'py-3 text-xs font-semibold text-stone-900 border-b-2 border-stone-900 whitespace-nowrap' : 'py-3 text-xs font-medium text-stone-500 hover:text-stone-900 whitespace-nowrap'"
            >
              Manage Stories ({{ storyService.stories().length }})
            </button>
          </div>

          <!-- Tab Body -->
          <div class="p-6 overflow-y-auto flex-1 space-y-6">
            @if (statusNotice(); as notice) {
              <div
                [class]="notice.type === 'success'
                  ? 'p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-xs font-medium flex items-center justify-between gap-2'
                  : 'p-3 bg-red-50 border border-red-200 text-red-900 rounded-lg text-xs font-medium flex items-center justify-between gap-2'"
              >
                <span>{{ notice.text }}</span>
                <button type="button" (click)="statusNotice.set(null)" class="text-stone-500 hover:text-stone-900">
                  <span class="material-icons text-sm">close</span>
                </button>
              </div>
            }

            <!-- TAB 1: PUBLISH NEWS -->
            @if (activeTab() === 'publish') {
              <div class="bg-white border border-stone-200 rounded-xl p-6 shadow-sm space-y-5">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
                  <div>
                    <h4 class="text-base font-serif font-bold text-stone-900">Publish New News Article</h4>
                    <p class="text-xs text-stone-500 font-sans">Articles published here appear immediately on the live site and sync to Supabase.</p>
                  </div>
                </div>

                <div class="space-y-1.5">
                  <label for="pub-title" class="block text-xs font-semibold text-stone-700 uppercase tracking-wider">Headline Title *</label>
                  <input
                    id="pub-title"
                    type="text"
                    [(ngModel)]="newTitle"
                    placeholder="E.g. Traditional Council Announces Annual Harvest Day Celebration"
                    class="w-full px-3.5 py-2.5 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                  />
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div class="space-y-1.5">
                    <label for="pub-category" class="block text-xs font-semibold text-stone-700 uppercase tracking-wider">Primary Category</label>
                    <select
                      id="pub-category"
                      [(ngModel)]="newCategory"
                      (ngModelChange)="onNewPrimaryCategoryChange($event)"
                      class="w-full px-3.5 py-2.5 text-xs border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-stone-900"
                    >
                      @for (cat of availableCategories; track cat) {
                        <option [value]="cat">{{ cat }}</option>
                      }
                    </select>
                  </div>
                  <div class="space-y-1.5">
                    <label for="pub-author" class="block text-xs font-semibold text-stone-700 uppercase tracking-wider">Author / Reporter</label>
                    <input
                      id="pub-author"
                      type="text"
                      [(ngModel)]="newAuthor"
                      placeholder="Ga-Sekororo Editorial"
                      class="w-full px-3.5 py-2.5 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                    />
                  </div>
                </div>

                <div class="space-y-1.5">
                  <span class="block text-xs font-semibold text-stone-700 uppercase tracking-wider">Assigned Categories</span>
                  <div class="flex flex-wrap gap-2">
                    @for (cat of availableCategories; track cat) {
                      <button
                        type="button"
                        (click)="toggleNewCategory(cat)"
                        [class]="newCategories().includes(cat)
                          ? 'px-3 py-1.5 bg-stone-900 text-white text-xs font-semibold rounded-lg shadow-xs'
                          : 'px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium rounded-lg transition-colors'"
                      >
                        {{ cat }}
                      </button>
                    }
                  </div>
                </div>

                <div class="space-y-2">
                  <label for="pub-image-url" class="block text-xs font-semibold text-stone-700 uppercase tracking-wider">Featured Picture (Upload or URL)</label>
                  <div class="flex flex-col sm:flex-row gap-2">
                    <input
                      id="pub-image-url"
                      type="text"
                      [(ngModel)]="newImageUrl"
                      placeholder="Upload a file or paste an image URL..."
                      class="flex-1 px-3.5 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                    />
                    <label class="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-700 hover:bg-amber-600 text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap">
                      <span class="material-icons text-sm">cloud_upload</span>
                      <span>{{ isUploadingPublishMedia() ? 'Uploading…' : 'Upload Photo' }}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        class="hidden"
                        [disabled]="isUploadingPublishMedia()"
                        (change)="onUploadNewStoryImage($event)"
                      />
                    </label>
                  </div>
                  @if (publishUploadError()) {
                    <p class="text-xs text-red-600">{{ publishUploadError() }}</p>
                  }
                  @if (newImageUrl) {
                    <div class="h-40 rounded-xl overflow-hidden border border-stone-200 bg-stone-100 relative">
                      <img [src]="newImageUrl" alt="Featured preview" class="w-full h-full object-cover" referrerpolicy="no-referrer" />
                      <button
                        type="button"
                        (click)="newImageUrl = ''"
                        class="absolute top-2 right-2 px-2.5 py-1 bg-stone-900/80 hover:bg-stone-900 text-white rounded-md text-[11px] font-medium"
                      >
                        Clear
                      </button>
                    </div>
                  }
                </div>

                <div class="space-y-1.5">
                  <label for="pub-excerpt" class="block text-xs font-semibold text-stone-700 uppercase tracking-wider">Short Summary / Excerpt (Optional)</label>
                  <textarea
                    id="pub-excerpt"
                    [(ngModel)]="newExcerpt"
                    rows="2"
                    placeholder="Brief 1-2 sentence summary (auto-generated from story content if left empty)..."
                    class="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                  ></textarea>
                </div>

                <div class="space-y-1.5">
                  <label for="pub-content" class="block text-xs font-semibold text-stone-700 uppercase tracking-wider">Full Story Content *</label>
                  <textarea
                    id="pub-content"
                    [(ngModel)]="newContent"
                    rows="6"
                    placeholder="Write the full news report here. Use blank lines between paragraphs..."
                    class="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                  ></textarea>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-stone-100">
                  <label class="inline-flex items-center gap-2 text-xs text-stone-700 font-medium cursor-pointer">
                    <input type="checkbox" [(ngModel)]="newIsFeatured" class="rounded border-stone-300 text-stone-900 focus:ring-stone-900" />
                    <span>Feature as Lead Story</span>
                  </label>

                  <button
                    type="button"
                    (click)="publishNewArticle()"
                    [disabled]="isPublishing() || isUploadingPublishMedia() || !newTitle.trim() || !newContent.trim()"
                    class="px-5 py-2.5 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 shadow-sm"
                  >
                    <span class="material-icons text-sm">publish</span>
                    <span>{{ isPublishing() ? 'Publishing…' : 'Publish News Article' }}</span>
                  </button>
                </div>
              </div>
            }

            <!-- TAB 2: UPLOAD FILES & GALLERY -->
            @if (activeTab() === 'media') {
              <div class="space-y-6">
                <div class="bg-white border border-stone-200 rounded-xl p-6 shadow-sm space-y-5">
                  <div class="border-b border-stone-100 pb-3">
                    <h4 class="text-base font-serif font-bold text-stone-900">Upload Media Files & Add to Gallery</h4>
                    <p class="text-xs text-stone-500 font-sans">
                      Upload photos, videos (MP4/WebM), or audio (MP3/WAV) to Supabase Storage, copy the hosted link, or publish straight to the Multimedia Gallery.
                    </p>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div class="space-y-1.5">
                      <label for="gal-title" class="block text-xs font-semibold text-stone-700 uppercase tracking-wider">Media Title *</label>
                      <input
                        id="gal-title"
                        type="text"
                        [(ngModel)]="galleryTitle"
                        placeholder="E.g. Ward 3 Community Heritage Ceremony"
                        class="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                      />
                    </div>
                    <div class="space-y-1.5">
                      <label for="gal-category" class="block text-xs font-semibold text-stone-700 uppercase tracking-wider">Gallery Category</label>
                      <select
                        id="gal-category"
                        [(ngModel)]="galleryCategory"
                        class="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-stone-900"
                      >
                        <option value="Local Events">Local Events</option>
                        <option value="People">People</option>
                        <option value="Places">Places</option>
                      </select>
                    </div>
                  </div>

                  <div class="space-y-2">
                    <label for="gal-file-url" class="block text-xs font-semibold text-stone-700 uppercase tracking-wider">Upload File (Image, Video, or Audio)</label>
                    <div class="flex flex-col sm:flex-row gap-2">
                      <input
                        id="gal-file-url"
                        type="text"
                        [(ngModel)]="galleryFileUrl"
                        placeholder="Uploaded Supabase file URL will appear here..."
                        class="flex-1 px-3.5 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                      />
                      <label class="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-amber-700 hover:bg-amber-600 text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap">
                        <span class="material-icons text-sm">cloud_upload</span>
                        <span>{{ isUploadingGalleryFile() ? 'Uploading…' : 'Choose & Upload File' }}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,audio/mpeg,audio/mp4,audio/wav,audio/ogg"
                          class="hidden"
                          [disabled]="isUploadingGalleryFile()"
                          (change)="onUploadGalleryFile($event)"
                        />
                      </label>
                    </div>
                    @if (galleryUploadError()) {
                      <p class="text-xs text-red-600">{{ galleryUploadError() }}</p>
                    }
                    @if (galleryFileUrl) {
                      <div class="flex items-center justify-between gap-2 p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-xs">
                        <span class="truncate text-stone-700">{{ galleryFileUrl }}</span>
                        <button
                          type="button"
                          (click)="copyUploadedUrl(galleryFileUrl)"
                          class="px-2.5 py-1 bg-white border border-stone-300 hover:bg-stone-100 rounded text-[11px] font-semibold text-stone-800 shrink-0"
                        >
                          {{ urlCopied() ? 'Copied' : 'Copy URL' }}
                        </button>
                      </div>
                    }
                  </div>

                  <div class="space-y-1.5">
                    <label for="gal-desc" class="block text-xs font-semibold text-stone-700 uppercase tracking-wider">Description (Optional)</label>
                    <textarea
                      id="gal-desc"
                      [(ngModel)]="galleryDescription"
                      rows="2"
                      placeholder="Short caption describing this photo or video..."
                      class="w-full px-3.5 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"
                    ></textarea>
                  </div>

                  <div class="flex justify-end pt-2 border-t border-stone-100">
                    <button
                      type="button"
                      (click)="saveGalleryEntry()"
                      [disabled]="isSavingGallery() || isUploadingGalleryFile() || !galleryTitle.trim() || !galleryFileUrl.trim()"
                      class="px-5 py-2.5 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-2"
                    >
                      <span class="material-icons text-sm">add_photo_alternate</span>
                      <span>{{ isSavingGallery() ? 'Saving…' : 'Publish to Gallery' }}</span>
                    </button>
                  </div>
                </div>

                <!-- Existing Gallery Items -->
                <div class="space-y-3">
                  <h4 class="text-sm font-serif font-bold text-stone-900">Published Gallery Items ({{ storyService.gallery().length }})</h4>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    @for (item of storyService.gallery(); track item.id) {
                      <div class="bg-white border border-stone-200 rounded-xl p-3 shadow-xs flex items-center justify-between gap-3">
                        <div class="flex items-center gap-3 min-w-0">
                          <img
                            [src]="item.thumbnailUrl || item.url"
                            [alt]="item.title"
                            class="w-12 h-12 rounded-lg object-cover bg-stone-100 shrink-0"
                            referrerpolicy="no-referrer"
                          />
                          <div class="min-w-0">
                            <span class="text-[10px] font-semibold text-amber-800 uppercase block">{{ item.category }} · {{ item.type }}</span>
                            <p class="text-xs font-semibold text-stone-900 truncate">{{ item.title }}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          (click)="storyService.deleteGalleryItem(item.id)"
                          class="p-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg transition-colors shrink-0"
                          title="Delete gallery item"
                        >
                          <span class="material-icons text-base">delete</span>
                        </button>
                      </div>
                    }
                  </div>
                </div>
              </div>
            }

            <!-- TAB 3: MODERATION QUEUE -->
            @if (activeTab() === 'moderation') {
              <div class="space-y-4">
                <div class="flex items-center justify-between">
                  <h4 class="text-sm font-serif font-bold text-stone-900">Community Submissions Awaiting Review</h4>
                  <span class="text-xs text-stone-500 font-sans">Approve to instantly publish to the live site.</span>
                </div>

                <div class="space-y-4">
                  @for (sub of storyService.submissions(); track sub.id) {
                    <div class="bg-white border border-stone-200 rounded-xl p-5 shadow-sm space-y-3">
                      <div class="flex items-center justify-between">
                        <div class="flex items-center gap-2">
                          <span class="px-2 py-0.5 bg-amber-100 text-amber-900 text-[10px] font-semibold uppercase tracking-wider rounded">{{ sub.type }}</span>
                          <span class="text-xs font-semibold text-stone-900 font-sans">{{ sub.title }}</span>
                        </div>
                        <span [class]="sub.status === 'Pending' ? 'text-xs font-semibold text-amber-600' : (sub.status === 'Approved' ? 'text-xs font-semibold text-emerald-600' : 'text-xs font-semibold text-red-600')">
                          {{ sub.status }}
                        </span>
                      </div>

                      <p class="text-xs text-stone-700 font-sans leading-relaxed">
                        {{ sub.content }}
                      </p>

                      @if (sub.mediaUrl) {
                        <div class="h-32 w-48 rounded-lg overflow-hidden border border-stone-200 bg-stone-100">
                          <img [src]="sub.mediaUrl" [alt]="sub.title" class="w-full h-full object-cover" referrerpolicy="no-referrer" />
                        </div>
                      }

                      <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 text-xs text-stone-500 font-sans">
                        <span>Submitted by <strong class="text-stone-800">{{ sub.submitter }}</strong> ({{ sub.email }}) on {{ sub.date }}</span>
                        
                        @if (sub.status === 'Pending') {
                          <div class="flex items-center gap-2">
                            <button 
                              type="button"
                              (click)="storyService.approveSubmission(sub.id)"
                              class="px-3 py-1.5 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-xs font-semibold transition-colors"
                            >
                              Approve & Publish
                            </button>
                            <button 
                              type="button"
                              (click)="storyService.rejectSubmission(sub.id)"
                              class="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-semibold transition-colors"
                            >
                              Reject
                            </button>
                          </div>
                        }
                      </div>
                    </div>
                  } @empty {
                    <p class="text-xs text-stone-500 italic py-8 text-center">No submissions in the moderation queue.</p>
                  }
                </div>
              </div>
            }

            <!-- TAB 4: MANAGE PUBLISHED STORIES -->
            @if (activeTab() === 'content') {
              <div class="space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 class="text-sm font-serif font-bold text-stone-900">Manage Published Articles & Media</h4>
                    <span class="text-xs text-stone-500 font-sans">Upload pictures to Supabase Storage or update headlines.</span>
                  </div>
                  <button
                    type="button"
                    (click)="activeTab.set('publish')"
                    class="inline-flex items-center gap-1.5 px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-xs font-semibold transition-colors"
                  >
                    <span class="material-icons text-sm">add</span>
                    <span>Publish New Article</span>
                  </button>
                </div>

                <div class="space-y-3">
                  @for (story of storyService.stories(); track story.id) {
                    <div class="bg-white border border-stone-200 rounded-xl p-4 shadow-sm flex items-center justify-between gap-4">
                      <div class="flex items-center gap-3 flex-1 min-w-0">
                        <img [src]="story.imageUrl" [alt]="story.title" class="w-12 h-12 rounded-lg object-cover bg-stone-100 shrink-0" referrerpolicy="no-referrer" />
                        <div class="space-y-1 min-w-0">
                          <div class="flex items-center gap-2 text-[10px] text-stone-500 font-sans">
                            <span class="font-semibold text-amber-800 uppercase">{{ story.category }}</span>
                            <span>· By {{ story.author }}</span>
                            <span>· {{ story.date }}</span>
                          </div>
                          <h5 class="text-sm font-serif font-bold text-stone-900 line-clamp-1">{{ story.title }}</h5>
                        </div>
                      </div>

                      <div class="flex items-center gap-2 shrink-0">
                        <button 
                          type="button"
                          (click)="startEditStory(story)"
                          class="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-xs font-semibold transition-colors"
                        >
                          Edit Media & Text
                        </button>
                        <button 
                          type="button"
                          (click)="storyService.deleteStory(story.id)"
                          class="p-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg transition-colors"
                          title="Delete story"
                        >
                          <span class="material-icons text-base">delete</span>
                        </button>
                      </div>
                    </div>
                  }
                </div>
              </div>
            }
          </div>

          <!-- Edit Story Modal with Picture & Supabase Storage Upload -->
          @if (editingStory(); as draft) {
            <div class="fixed inset-0 z-60 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
              <div class="bg-white w-full max-w-xl rounded-2xl p-6 space-y-4 shadow-2xl my-auto">
                <div class="flex items-center justify-between border-b border-stone-200 pb-3">
                  <h4 class="text-base font-serif font-bold text-stone-900">Edit News Article, Picture & Media</h4>
                  <button type="button" (click)="editingStory.set(null)" class="text-stone-400 hover:text-stone-900">
                    <span class="material-icons">close</span>
                  </button>
                </div>
                
                <div class="space-y-1">
                  <label for="edit-title" class="block text-xs font-semibold text-stone-700 uppercase">Headline Title</label>
                  <input id="edit-title" type="text" [(ngModel)]="draft.title" class="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900" />
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div class="space-y-1">
                    <label for="edit-category" class="block text-xs font-semibold text-stone-700 uppercase">Primary Category</label>
                    <select id="edit-category" [(ngModel)]="draft.category" class="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-stone-900">
                      @for (cat of availableCategories; track cat) {
                        <option [value]="cat">{{ cat }}</option>
                      }
                    </select>
                  </div>
                  <div class="space-y-1">
                    <label for="edit-author" class="block text-xs font-semibold text-stone-700 uppercase">Author / Source</label>
                    <input id="edit-author" type="text" [(ngModel)]="draft.author" class="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900" />
                  </div>
                </div>

                <div class="space-y-1">
                  <span class="block text-xs font-semibold text-stone-700 uppercase">Assigned Categories (Select one or more)</span>
                  <div class="flex flex-wrap gap-2 pt-1">
                    @for (cat of availableCategories; track cat) {
                      <button 
                        type="button"
                        (click)="toggleCategory(cat)"
                        [class]="isCategorySelected(cat) ? 'px-3 py-1 bg-stone-900 text-white text-xs font-semibold rounded-lg shadow-sm' : 'px-3 py-1 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium rounded-lg transition-colors'"
                      >
                        {{ cat }}
                      </button>
                    }
                  </div>
                </div>

                <div class="space-y-1.5">
                  <label for="edit-image-url" class="block text-xs font-semibold text-stone-700 uppercase">Featured Picture</label>
                  <div class="flex flex-col sm:flex-row gap-2">
                    <input id="edit-image-url" type="text" [(ngModel)]="draft.imageUrl" placeholder="Paste image URL or upload to Supabase..." class="flex-1 px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900" />
                    <label class="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap">
                      <span class="material-icons text-sm">cloud_upload</span>
                      <span>{{ isUploadingMedia() ? 'Uploading…' : 'Upload to Supabase' }}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        class="hidden"
                        [disabled]="isUploadingMedia()"
                        (change)="onUploadStoryImage($event)"
                      />
                    </label>
                  </div>
                  @if (uploadError()) {
                    <p class="text-xs text-red-600">{{ uploadError() }}</p>
                  }
                </div>

                @if (draft.imageUrl) {
                  <div class="h-32 rounded-xl bg-stone-100 overflow-hidden border border-stone-200">
                    <img [src]="draft.imageUrl" alt="Preview" class="w-full h-full object-cover" referrerpolicy="no-referrer" />
                  </div>
                }

                <div class="space-y-1">
                  <label for="edit-excerpt" class="block text-xs font-semibold text-stone-700 uppercase">Excerpt Summary</label>
                  <textarea id="edit-excerpt" [(ngModel)]="draft.excerpt" rows="2" class="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"></textarea>
                </div>

                <div class="space-y-1">
                  <label for="edit-content" class="block text-xs font-semibold text-stone-700 uppercase">Full Story Content</label>
                  <textarea id="edit-content" [(ngModel)]="draft.content" rows="5" class="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-stone-900"></textarea>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-200">
                  <label class="inline-flex items-center gap-2 text-xs text-stone-700 font-medium cursor-pointer">
                    <input type="checkbox" [(ngModel)]="draft.isFeatured" class="rounded border-stone-300 text-stone-900" />
                    <span>Feature as Lead Story</span>
                  </label>
                  <div class="flex gap-3">
                    <button type="button" (click)="editingStory.set(null)" class="px-4 py-2 text-xs text-stone-600 font-medium">Cancel</button>
                    <button type="button" (click)="saveEditedStory()" [disabled]="isUploadingMedia() || isSavingEdit()" class="px-5 py-2 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition-colors">
                      {{ isSavingEdit() ? 'Saving…' : 'Save Media & Story' }}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          }

        </div>
      </div>
    }
  `
})
export class AdminDashboard {
  storyService = inject(StoryService);
  activeTab = signal<AdminTab>('publish');
  editingStory = signal<Story | null>(null);
  availableCategories = ['News', 'Entertainment', 'Community', 'Culture', 'Business', 'Sports'];

  // Publish News state
  newTitle = '';
  newCategory = 'News';
  newCategories = signal<string[]>(['News']);
  newAuthor = 'Ga-Sekororo Editorial';
  newImageUrl = '';
  newExcerpt = '';
  newContent = '';
  newIsFeatured = false;
  isUploadingPublishMedia = signal(false);
  publishUploadError = signal<string | null>(null);
  isPublishing = signal(false);

  // Upload Files & Gallery state
  galleryTitle = '';
  galleryCategory: GalleryItem['category'] = 'Local Events';
  galleryFileUrl = '';
  galleryDescription = '';
  galleryType: 'image' | 'video' = 'image';
  isUploadingGalleryFile = signal(false);
  galleryUploadError = signal<string | null>(null);
  isSavingGallery = signal(false);
  urlCopied = signal(false);

  // Edit story state
  isUploadingMedia = signal(false);
  uploadError = signal<string | null>(null);
  isSavingEdit = signal(false);

  statusNotice = signal<{ type: 'success' | 'error'; text: string } | null>(null);

  pendingCount = () => {
    return this.storyService.submissions().filter(s => s.status === 'Pending').length;
  };

  closeAdmin() {
    this.editingStory.set(null);
    this.storyService.isAdminOpen.set(false);
  }

  private showNotice(type: 'success' | 'error', text: string) {
    this.statusNotice.set({ type, text });
    setTimeout(() => {
      if (this.statusNotice()?.text === text) {
        this.statusNotice.set(null);
      }
    }, 5000);
  }

  onNewPrimaryCategoryChange(cat: string) {
    this.newCategories.update(list => (list.includes(cat) ? list : [cat, ...list]));
  }

  toggleNewCategory(cat: string) {
    this.newCategories.update(list => {
      if (list.includes(cat)) {
        const next = list.filter(c => c !== cat);
        return next.length > 0 ? next : [this.newCategory];
      }
      return [...list, cat];
    });
  }

  async onUploadNewStoryImage(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.isUploadingPublishMedia.set(true);
    this.publishUploadError.set(null);

    const res = await this.storyService.uploadMedia(file, 'stories');
    this.isUploadingPublishMedia.set(false);

    if (res.url) {
      this.newImageUrl = res.url;
    } else {
      this.publishUploadError.set(res.error || 'Could not upload image.');
    }
    input.value = '';
  }

  async publishNewArticle() {
    const title = this.newTitle.trim();
    const content = this.newContent.trim();
    if (!title || !content || this.isPublishing() || this.isUploadingPublishMedia()) return;

    this.isPublishing.set(true);
    const cats = this.newCategories().length > 0 ? this.newCategories() : [this.newCategory];
    const wordCount = content.split(/\s+/).filter(Boolean).length;
    const readMinutes = Math.max(1, Math.ceil(wordCount / 180));

    const newStory: Story = {
      id: 'story_' + Date.now(),
      title,
      excerpt: this.newExcerpt.trim() || content.slice(0, 140) + (content.length > 140 ? '...' : ''),
      content,
      category: this.newCategory || cats[0] || 'News',
      categories: cats,
      author: this.newAuthor.trim() || 'Ga-Sekororo Editorial',
      date: 'Today',
      readTime: `${readMinutes} min read`,
      imageUrl: this.newImageUrl.trim() || '/src/assets/images/hero_sekororo_valley_1790237855080.jpg',
      isFeatured: this.newIsFeatured,
      views: 1,
      likes: 0,
      comments: [],
    };

    const res = await this.storyService.publishStoryAsync(newStory);
    this.isPublishing.set(false);

    if (!res.success) {
      this.showNotice('error', res.error || 'Published locally, but failed to save to Supabase.');
      return;
    }

    this.newTitle = '';
    this.newExcerpt = '';
    this.newContent = '';
    this.newImageUrl = '';
    this.newIsFeatured = false;
    this.publishUploadError.set(null);
    this.showNotice(
      'success',
      res.persisted
        ? `Published "${newStory.title}" to the live site and saved to Supabase.`
        : `Published "${newStory.title}" locally (configure Supabase keys to persist across deployments).`
    );
  }

  async onUploadGalleryFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.isUploadingGalleryFile.set(true);
    this.galleryUploadError.set(null);

    const folder = file.type.startsWith('audio/') ? 'podcasts' : 'gallery';
    const res = await this.storyService.uploadMedia(file, folder);
    this.isUploadingGalleryFile.set(false);

    if (res.url) {
      this.galleryFileUrl = res.url;
      this.galleryType = file.type.startsWith('video/') ? 'video' : 'image';
      if (!this.galleryTitle.trim()) {
        this.galleryTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      }
    } else {
      this.galleryUploadError.set(res.error || 'Could not upload file.');
    }
    input.value = '';
  }

  async copyUploadedUrl(url: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(url).catch(() => undefined);
    }
    this.urlCopied.set(true);
    setTimeout(() => this.urlCopied.set(false), 2000);
  }

  async saveGalleryEntry() {
    const title = this.galleryTitle.trim();
    const url = this.galleryFileUrl.trim();
    if (!title || !url || this.isSavingGallery() || this.isUploadingGalleryFile()) return;

    this.isSavingGallery.set(true);
    const isVideo = this.galleryType === 'video' || /\.(mp4|webm)(\?|$)/i.test(url);
    const res = await this.storyService.addGalleryItemAsync({
      title,
      category: this.galleryCategory,
      type: isVideo ? 'video' : 'image',
      url,
      thumbnailUrl: isVideo ? '/src/assets/images/hero_sekororo_valley_1790237855080.jpg' : url,
      description: this.galleryDescription.trim(),
      date: 'Today',
    });
    this.isSavingGallery.set(false);

    if (!res.success) {
      this.showNotice('error', res.error || 'Added locally, but failed to save gallery item to Supabase.');
      return;
    }

    this.galleryTitle = '';
    this.galleryFileUrl = '';
    this.galleryDescription = '';
    this.galleryUploadError.set(null);
    this.showNotice(
      'success',
      res.persisted
        ? `Added "${title}" to the Multimedia Gallery and saved to Supabase.`
        : `Added "${title}" to the Multimedia Gallery locally.`
    );
  }

  startEditStory(story: Story) {
    this.uploadError.set(null);
    this.editingStory.set({ 
      ...story, 
      categories: story.categories ? [...story.categories] : [story.category || 'News'] 
    });
  }

  async onUploadStoryImage(event: Event) {
    const draft = this.editingStory();
    if (!draft) return;
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.isUploadingMedia.set(true);
    this.uploadError.set(null);

    const res = await this.storyService.uploadMedia(file, 'stories');
    this.isUploadingMedia.set(false);

    if (res.url) {
      this.editingStory.update(current => (current ? { ...current, imageUrl: res.url! } : null));
    } else {
      this.uploadError.set(res.error || 'Could not upload image.');
    }
    input.value = '';
  }

  toggleCategory(cat: string) {
    this.editingStory.update(draft => {
      if (!draft) return null;
      const currentCats = draft.categories ?? [];
      const nextCats = currentCats.includes(cat)
        ? currentCats.filter(c => c !== cat)
        : [...currentCats, cat];
      return {
        ...draft,
        categories: nextCats,
        category: nextCats[0] ?? draft.category,
      };
    });
  }

  isCategorySelected(cat: string): boolean {
    return !!this.editingStory()?.categories?.includes(cat);
  }

  async saveEditedStory() {
    const draft = this.editingStory();
    if (!draft || this.isSavingEdit()) return;
    const finalDraft: Story = {
      ...draft,
      categories: draft.categories && draft.categories.length > 0 ? draft.categories : [draft.category || 'News'],
    };

    this.isSavingEdit.set(true);
    const res = await this.storyService.updateStoryAsync(finalDraft);
    this.isSavingEdit.set(false);

    if (!res.success) {
      this.showNotice('error', res.error || 'Updated locally, but failed to save changes to Supabase.');
      return;
    }

    this.editingStory.set(null);
    this.showNotice(
      'success',
      res.persisted
        ? 'Story, media, and categories saved to Supabase!'
        : 'Story and media updated locally.'
    );
  }
}
