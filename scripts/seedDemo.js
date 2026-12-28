require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const LearningPath = require('../models/LearningPath');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const { generateUniqueSlug } = require('../utils/slugify');

async function seedDemo() {
  try {
    await connectDB();

    const admin = await User.findOne({ role: 'admin' });
    if (!admin) {
      console.error('[SeedDemo] No admin account found. Run "npm run seed:admin" first.');
      process.exitCode = 1;
      return;
    }

    const demoPaths = [
      {
        title: 'Modern JavaScript Foundations',
        description:
          'Master core JavaScript fundamentals from variables and closures to asynchronous programming and DOM manipulation—curated to eliminate tutorial hopping.',
        difficulty: 'Beginner',
        estimatedDuration: '6 hours',
        published: true,
        modules: [
          {
            title: 'Core Syntax & Mental Models',
            description: 'Build rock-solid intuition for values, scope, functions, and control flow.',
            lessons: [
              {
                title: 'JavaScript Crash Course & Execution Model',
                description:
                  'Learn how JavaScript variables, types, functions, and loops work together inside the browser runtime. Follow along in your editor and pause to test snippets in DevTools.',
                youtubeUrl: 'https://www.youtube.com/watch?v=W6NZfCO5SIk',
                duration: '48 min',
                learningObjectives: [
                  'Understand let, const, and primitive vs reference types',
                  'Write clean reusable functions and conditional logic',
                  'Use Chrome DevTools console to inspect runtime behavior'
                ],
                resources: [
                  { title: 'MDN JavaScript Guide', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide' },
                  { title: 'JavaScript.info Fundamentals', url: 'https://javascript.info/first-steps' }
                ],
                assignments: [
                  'Create a tip calculator script that handles edge cases like zero bill amount.',
                  'Write a fizzBuzz function using clean arrow-function syntax and test it in Node.js.'
                ]
              },
              {
                title: 'Asynchronous JavaScript: Promises & Async/Await',
                description:
                  'Stop fighting callbacks. Learn how the event loop schedules microtasks, how Promises compose cleanly, and how async/await simplifies real API calls.',
                youtubeUrl: 'https://www.youtube.com/watch?v=PoRJizFvM7s',
                duration: '24 min',
                learningObjectives: [
                  'Explain the difference between callbacks, Promises, and async/await',
                  'Handle asynchronous failures gracefully with try/catch',
                  'Fetch JSON data and render structured output'
                ],
                resources: [
                  { title: 'MDN: Using Promises', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises' },
                  { title: 'MDN: Fetch API', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API' }
                ],
                assignments: [
                  'Refactor a chained .then() fetch example to async/await with proper error handling.',
                  'Build a small CLI script using Promise.all to fetch two public JSON endpoints concurrently.'
                ]
              }
            ]
          },
          {
            title: 'Working with the Browser DOM',
            description: 'Turn static HTML pages into responsive, accessible interactive interfaces using vanilla JavaScript.',
            lessons: [
              {
                title: 'DOM Manipulation & Event Handling',
                description:
                  'Learn how to select elements, listen to user events, update classes safely, and avoid common XSS pitfalls by preferring textContent over innerHTML.',
                youtubeUrl: 'https://www.youtube.com/watch?v=5fb2aPlgoys',
                duration: '35 min',
                learningObjectives: [
                  'Query and update DOM nodes cleanly without a framework',
                  'Use event delegation for dynamic lists',
                  'Prevent default form behavior when validating client-side'
                ],
                resources: [
                  { title: 'MDN: Introduction to the DOM', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Document_Object_Model/Introduction' }
                ],
                assignments: [
                  'Build a keyboard-accessible task list supporting add, toggle complete, and delete actions.',
                  'Persist your task list state in localStorage across page reloads.'
                ]
              }
            ]
          }
        ]
      },
      {
        title: 'Node.js & Express Backend Mastery',
        description:
          'Go from your first HTTP server to structuring clean MVC web apps with Express, MongoDB, authentication, and secure deployment workflows.',
        difficulty: 'Intermediate',
        estimatedDuration: '8 hours',
        published: true,
        modules: [
          {
            title: 'HTTP, Node.js Runtime & Express',
            description: 'Understand the request-response lifecycle and build structured Express routers and middleware.',
            lessons: [
              {
                title: 'Node.js Full Course Overview',
                description:
                  'Explore the Node.js module system, filesystem utilities, asynchronous I/O, and how Node serves thousands of concurrent requests with a single event loop.',
                youtubeUrl: 'https://www.youtube.com/watch?v=TlB_eWDSMt4',
                duration: '1 hr 18 min',
                learningObjectives: [
                  'Use CommonJS modules and core Node APIs (path, fs, http)',
                  'Explain non-blocking I/O and the Node event loop',
                  'Initialize and manage dependencies cleanly with npm'
                ],
                resources: [
                  { title: 'Node.js Official Docs', url: 'https://nodejs.org/en/docs' },
                  { title: 'Express.js Guide', url: 'https://expressjs.com/en/guide/routing.html' }
                ],
                assignments: [
                  'Build a tiny Node HTTP server returning JSON health status and current uptime.',
                  'Split your routes and handler functions into separate modules.'
                ]
              },
              {
                title: 'Building REST APIs with Express Middleware',
                description:
                  'Structure clean controllers, validate user inputs before touching your database, and return consistent HTTP status codes.',
                youtubeUrl: 'https://www.youtube.com/watch?v=SccSCuHhOw0',
                duration: '35 min',
                learningObjectives: [
                  'Chain Express middleware functions safely',
                  'Implement centralized error handling',
                  'Validate request payloads on the server'
                ],
                resources: [
                  { title: 'MDN HTTP Status Codes', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status' }
                ],
                assignments: [
                  'Create CRUD endpoints for a bookmarks resource with input validation.',
                  'Add a centralized 404 and error-handling middleware.'
                ]
              }
            ]
          }
        ]
      }
    ];

    for (const pathData of demoPaths) {
      const existing = await LearningPath.findOne({ title: pathData.title });
      if (existing) {
        console.log(`[SeedDemo] Skipping existing path: "${pathData.title}"`);
        continue;
      }

      const slug = await generateUniqueSlug(pathData.title);
      const pathDoc = await LearningPath.create({
        title: pathData.title,
        slug,
        description: pathData.description,
        thumbnail: '',
        difficulty: pathData.difficulty,
        estimatedDuration: pathData.estimatedDuration,
        published: pathData.published,
        createdBy: admin._id
      });

      for (let mIdx = 0; mIdx < pathData.modules.length; mIdx += 1) {
        const modData = pathData.modules[mIdx];
        const modDoc = await Module.create({
          learningPath: pathDoc._id,
          title: modData.title,
          description: modData.description,
          order: mIdx + 1
        });

        for (let lIdx = 0; lIdx < modData.lessons.length; lIdx += 1) {
          const lessonData = modData.lessons[lIdx];
          await Lesson.create({
            module: modDoc._id,
            title: lessonData.title,
            description: lessonData.description,
            youtubeUrl: lessonData.youtubeUrl,
            duration: lessonData.duration,
            learningObjectives: lessonData.learningObjectives,
            resources: lessonData.resources,
            assignments: lessonData.assignments,
            order: lIdx + 1,
            published: true
          });
        }
      }

      console.log(`[SeedDemo] Created learning path: "${pathData.title}"`);
    }

    console.log('[SeedDemo] Done.');
  } catch (err) {
    console.error('[SeedDemo] Failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedDemo();
