const mongoose = require('mongoose');
require('dotenv').config();

mongoose.connect(process.env.MONGO_URI).then(async () => {
  const QueueEntry = require('./models/QueueEntry');

  // Show current state
  const counts = await QueueEntry.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 } } }
  ]);
  console.log('Current QueueEntry status breakdown:');
  counts.forEach(c => console.log(`  ${c._id}: ${c.count}`));

  // Clear ALL non-confirmed entries (safe for dev/testing)
  const r = await QueueEntry.updateMany(
    { status: { $in: ['admitted', 'abandoned', 'waiting'] } },
    { $set: { status: 'expired' } }
  );
  console.log(`\n✓ Cleared ${r.modifiedCount} additional stuck entries.`);

  const after = await QueueEntry.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 } } }
  ]);
  console.log('\nAfter cleanup:');
  after.forEach(c => console.log(`  ${c._id}: ${c.count}`));

  process.exit(0);
}).catch((e) => {
  console.error('Error:', e.message);
  process.exit(1);
});
