const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500
    }
  },
  { _id: false }
);

const lessonSchema = new mongoose.Schema(
  {
    module: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Module',
      required: [true, 'Module is required'],
      index: true
    },
    title: {
      type: String,
      required: [true, 'Lesson title is required'],
      trim: true,
      minlength: [2, 'Lesson title must be at least 2 characters'],
      maxlength: [160, 'Lesson title must be at most 160 characters']
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [5000, 'Description must be at most 5000 characters']
    },
    youtubeUrl: {
      type: String,
      required: [true, 'YouTube URL is required'],
      trim: true,
      maxlength: [500, 'YouTube URL must be at most 500 characters']
    },
    learningObjectives: {
      type: [String],
      default: []
    },
    resources: {
      type: [resourceSchema],
      default: []
    },
    assignments: {
      type: [String],
      default: []
    },
    duration: {
      type: String,
      trim: true,
      default: '',
      maxlength: [40, 'Duration must be at most 40 characters']
    },
    order: {
      type: Number,
      default: 0,
      min: 0
    },
    published: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

lessonSchema.index({ module: 1, order: 1, createdAt: 1 });
lessonSchema.index({ published: 1 });

module.exports = mongoose.model('Lesson', lessonSchema);
