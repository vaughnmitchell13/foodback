# Foodback

## Problem Statement
W&M Dining offers students the ability to text 'WMDINING' to 78779 if they have any questions, concerns, or feedback on anything dining-related, However, students don't really have a place to share comments about the general quality of the food they eat. W&M Dining takes foreign object reports and accomodating for allergies seriously, but can you imagine a student submitting a comment on how "soggy" the fries are and expecting a genuine response back? In other words, W&M Dining concerns itself mainly with the logistical/operations side of the dining experience more than fielding feedback from students about what they actually eat. This is not necessarily a "flaw" per se as much as it is a function of the dining department, but there is largely a gap in how students and the dining department interface.

Additionally, a large problem that students face in the dining halls is when items are not displaying accurate nutrition information, whether it be unreplaced Aramark labels or TV screens that reflect inaccurate calorie totals. Foodback's data collection allows students to precisely understand the nutrition information given serving sizes, and ultimately enable students to build plates they plan to eat so they know their intake before walking in the dining hall.

## Solution
Foodback seeks to be a casual, feedback-based app that students can provide recommendations on what is actually good food and what should be avoided that day, while maintaining the ability to . The dining experience at W&M seems to be something that students bond over not because it is world-class, but because it is questionable. With Westwoods set to open in Spring 2027, and especially because students are expecting an improvement in quality, Foodback can be the middleman that connects students on the dining experience.

## What Foodback Automates
Foodback automates data collection in an area that W&M Dining currently, to our awareness, does not collect data on. Feedback that W&M accepts is primarily through reports, but no open-ended platform exists quite yet. This application can be used to provide feedback to the dining service department on what items students enjoy or dislike, allow students to reliably plan their meals, and in turn improve menus going forward. We believe that since Foodback is an app developed by students, they will feel more comfortable expressing their feedback.

## Features
- Menu: Contains today's Commons and Marketplace menus across all stations. Organized by breakfast, lunch and dinner. Filters available by date and meal (Commons: Breakfast, brunch, lunch, dinner, all day; Marketplace: Breakfast, lunch, dinner). Menus populated by a daily GitHub Actions workflow that queries, transforms, and loads menu data into Foodback for the next day. A map for Commons makes the user experience easier to find items, though Marketplace's map is not implemented.
- Rating: Users can upvote/downvote items. Voting opens on an item when it is actually served to students.
- Dish Details/Comments: Each dish earns its own page for nutrition information, ingredients, allergens, and the ability to comment on dishes that other users can browse. 
- Dashboard: Contains most popular items and least popular items for the filtered date, meal, and dining hall. Featured comments (student notes) are scored by SQL functions. A 0 is assigned to standalone reactions and unrecognizable reviews, a 1 is assigned to general impressions about the dish itself, and a 2 is assigned to concrete observations like texture, taste, temperature, or size.
- Favorites: On a menu, users can tag items they enjoyed and favorite them.
- Build-a-plate: For a selected date, meal, and dining hall, students can select items that sum nutrition information across all selected items.
- WM-secured authentication/authorization: Foodback protects WM dining data and exposes ratings/comments only to users that sign-up with a WM email. 
- Content moderation: Comments are passed to OpenAI's content moderation API (omni-moderation-latest), which does a preliminary check before Foodback accepts and scores them.

## Technology stack

| Component | How Foodback uses it |
| --- | --- |
| Web app | Vercel hosts the Next.js App Router application. The interface is built with React and TypeScript and styled with Tailwind CSS and CSS Modules. [Web app](web/) |
| Database and sign-in | Supabase hosts PostgreSQL, which stores menus, nutrition data, votes, favorites, and comments. Supabase Auth handles email verification for `@wm.edu` accounts. Row-level security policies and SQL functions control access to the data. [Database migrations](supabase/migrations/) |
| Daily menu import | GitHub Actions runs a Python importer that fetches Commons and Marketplace menus from W&M Dining’s GraphQL API, transforms the recipes and serving sizes, and writes them to PostgreSQL for the web app to read. [Import workflow](.github/workflows/daily-commons-menu.yml) · [Python importer](python/import_day.py) |
| Comment moderation and Student notes | Supabase Cron invokes a TypeScript Edge Function when comments are waiting for screening. The worker checks for contact details and sends eligible comment text to OpenAI’s `omni-moderation-latest`. PostgreSQL scores published comments and selects up to three Student notes for the selected hall, date, and meal. [Moderation worker](supabase/functions/screen-comments/worker.ts) · [Student notes rules](web/README.md#how-student-notes-are-selected) |
