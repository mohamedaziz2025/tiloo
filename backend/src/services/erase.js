const M = require('../models');
const { removeMedia } = require('./upload');

// Efface un enfant et tout ce qui le concerne (vidéos, missions, conversations, usage…).
async function eraseChildren(ids) {
  if (!ids.length) return;
  const videos = await M.Video.find({ child: { $in: ids } });
  videos.forEach((v) => removeMedia(v.url));
  const missions = await M.Mission.find({ child: { $in: ids } });
  missions.forEach((m) => removeMedia(m.photoUrl));
  // Conversations privées de ces enfants ; dans un groupe, l'enfant est seulement retiré.
  const convs = await M.Conversation.find({ children: { $in: ids } });
  const own = convs.filter((c) => c.children.every((k) => ids.some((id) => String(id) === String(k))) || ['family', 'tiloo', 'direct'].includes(c.kind));
  await Promise.all([
    M.Video.deleteMany({ child: { $in: ids } }),
    M.Mission.deleteMany({ child: { $in: ids } }),
    M.Note.deleteMany({ child: { $in: ids } }),
    M.Alert.deleteMany({ child: { $in: ids } }),
    M.Usage.deleteMany({ child: { $in: ids } }),
    M.StarTx.deleteMany({ child: { $in: ids } }),
    M.TrophyTx.deleteMany({ child: { $in: ids } }),
    M.GameResult.deleteMany({ child: { $in: ids } }),
    M.RewardRequest.deleteMany({ child: { $in: ids } }),
    M.Reel.deleteMany({ child: { $in: ids } }),
    M.Source.deleteMany({ child: { $in: ids } }),
    M.Location.deleteMany({ child: { $in: ids } }),
    M.Friendship.deleteMany({ $or: [{ a: { $in: ids } }, { b: { $in: ids } }] }),
    M.Message.deleteMany({ conversation: { $in: own.map((c) => c._id) } }),
    M.Conversation.deleteMany({ _id: { $in: own.map((c) => c._id) } }),
    M.Conversation.updateMany({ children: { $in: ids } }, { $pull: { children: { $in: ids } } }),
    M.Child.deleteMany({ _id: { $in: ids } }),
  ]);
}

// Efface une famille entière : enfants, adultes, abonnements et données.
async function eraseFamily(familyId) {
  const children = await M.Child.find({ family: familyId }).select('_id');
  await eraseChildren(children.map((c) => c._id));
  await Promise.all([
    M.Mission.deleteMany({ family: familyId }),
    M.Note.deleteMany({ family: familyId }),
    M.Alert.deleteMany({ family: familyId }),
    M.StarTx.deleteMany({ family: familyId }),
    M.RewardRequest.deleteMany({ family: familyId }),
    M.Subscription.deleteMany({ family: familyId }),
    M.User.deleteMany({ family: familyId }),
    M.Family.deleteOne({ _id: familyId }),
  ]);
}

module.exports = { eraseChildren, eraseFamily };
