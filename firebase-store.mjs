export function createDominoStore(sdk, db) {
  const account = uid => sdk.doc(db,'dominoAccounts',uid);
  const game = (uid,id) => sdk.doc(sdk.collection(account(uid),'games'),id);
  const paths = {
    preferences: uid => sdk.doc(sdk.collection(account(uid),'settings'),'preferences'),
    game,
  };

  async function readAccount(uid) {
    const preferences = await sdk.getDocFromServer(paths.preferences(uid));
    const games = await sdk.getDocsFromServer(sdk.collection(account(uid),'games'));
    return {
      preferences: preferences.exists() ? preferences.data() : null,
      games: new Map(games.docs.map(entry=>[entry.id,entry.data()])),
    };
  }

  function writeRecord(reference, expectedRevision, value) {
    return sdk.runTransaction(db,async transaction => {
      const snapshot = await transaction.get(reference);
      const current = snapshot.exists() ? snapshot.data() : null;
      const revision = current?.revision ?? 0;
      if (revision !== expectedRevision) return {saved:false,current};
      const next = {revision:revision+1,payload:JSON.stringify(value),updatedAt:sdk.serverTimestamp()};
      transaction.set(reference,next);
      return {saved:true,revision:next.revision};
    });
  }

  return {
    readAccount,
    writePreferences: (uid,result,revision) => writeRecord(paths.preferences(uid),revision,result),
    writeGame: (uid,id,result,revision) => writeRecord(paths.game(uid,id),revision,result),
  };
}
