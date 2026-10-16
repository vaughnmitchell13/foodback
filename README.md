# Foodback

## Problem Statement
W&M Dining offers students the ability to text 'WMDINING' to 78779 if they have any questions, concerns, or feedback on anything dining-related, However, students don't really have a place to share comments about the general quality of the food they eat. W&M Dining takes foreign object reports and accomodating for allergies seriously, but can you imagine a student submitting a comment on how "soggy" the fries are and expecting a genuine response back? In other words, W&M Dining concerns itself mainly with the logistical/operations side of the dining experience more than fielding feedback from students about what they actually eat. This is not necessarily a "flaw" per se as much as it is a function of the dining department, but there is largely a gap in how students and the dining department interface.

## Solution
Foodback seeks to be a casual, low-stakes, upvote/downvote oriented app that students can provide recommendations on what is actually good food and what should be avoided that day. The dining experience at W&M seems to be something that students bond over not because it is world-class, but because it is questionable. With Westwoods set to open in Spring 2027, and especially because students are expecting an improvement in quality, Foodback can be the middleman that connects students on the dining experience.

## What Foodback Automates
Foodback automates data collection in an area that W&M Dining currently, to our awareness, does not collect data on. This automation can be used to provide feedback to the dining service department on what items students enjoy or dislike, and in turn improve menus going forward. We believe that since Foodback is an app developed by students, they will feel more comfortable expressing their feedback.

## Proposed Features
- Menu tab: Contains today's menu with user interactions and comments tagged underneath. Organized by breakfast, lunch and dinner.
- Dashboard: Contains most popular items and least popular items for that day/week
- Meal planning: Workflow that recommends items based on your proposed intake that week
- ...

## Our Proposed Workflow (subject to change)
- Weekly-triggered webscraping script that collects menu information from the [dining website]("https://williamandmary.mydininghub.com/en/locations"). This is available without SSO, and will provide the basis for menu population in the app. The script collects: item name, description, calorie count, serving size, tags, and (optional) macros.
- A relational database to store system-generated data and user interaction data (need to research what would be best).
- A framework for our frontend (probably Next.js), which renders menu information for that day and provides the interface for which users can cast their votes/comment.

## Concerns
- Content moderation is important here, we should be cautious about users commenting anything about food items. Prioritize reactions will be limited to upvotes, downvotes, and tags (thumbs up emoji, thumbs down emoji, fire emoji, vomit emoji, etc.); comments still available.
- Authentication and authorization limited to W&M students only: one student, one vote.