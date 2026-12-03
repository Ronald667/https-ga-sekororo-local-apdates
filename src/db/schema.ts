import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp, boolean } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const stories = pgTable('stories', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  excerpt: text('excerpt').notNull(),
  content: text('content').notNull(),
  category: text('category').notNull(),
  categories: text('categories').array().notNull(),
  author: text('author').notNull(),
  date: text('date').notNull(),
  readTime: text('read_time').notNull(),
  imageUrl: text('image_url').notNull(),
  isFeatured: boolean('is_featured').default(false),
  views: integer('views').default(0),
  likes: integer('likes').default(0),
  createdAt: timestamp('created_at').defaultNow(),
});

export const comments = pgTable('comments', {
  id: text('id').primaryKey(),
  storyId: text('story_id').references(() => stories.id).notNull(),
  author: text('author').notNull(),
  text: text('text').notNull(),
  date: text('date').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const storiesRelations = relations(stories, ({ many }) => ({
  comments: many(comments),
}));

export const commentsRelations = relations(comments, ({ one }) => ({
  story: one(stories, {
    fields: [comments.storyId],
    references: [stories.id],
  }),
}));
