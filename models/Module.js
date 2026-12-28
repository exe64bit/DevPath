const mongoose = require('mongoose');

const moduleSchema = new mongoose.Schema(
  {
    learningPath: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LearningPath',
      required: [true, 'Learning path is required'],
      index: true
    },
    title: {
      type: String,
      required: [true, 'Module title is required'],
      trim: true,
      minlength: [2, 'Module title must be at least 2 characters'],
      maxlength: [140, 'Module title must be at most 140 characters']
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1200, 'Module description must be at most 1200 characters']
    },
    order: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    timestamps: true
  }
);

moduleSchema.index({ learningPath: 1, order: 1, createdAt: 1 });

module.exports = mongoose.model('Module', moduleSchema);
