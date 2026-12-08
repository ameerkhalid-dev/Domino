// The app keeps playing from storage while this module synchronizes on demand.
const SETTINGS = 'settings';
const defaults = {theme:'dark',roster:[],activeId:null,lastJoke:-1};

function records(state) {
  const settings = {};
  for (const [key,fallback] of Object.entries(defaults)) settings[key] = state[key] ?? fallback;
  const items = new Map([[SETTINGS,JSON.stringify(settings)]]);
  for (const game of state.sessions) items.set('game:'+game.id,JSON.stringify(game));
  return items;
}

async function checksum(value) {
  const bytes = new TextEncoder().encode(value ?? 'null');
  const digest = await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}

export function createDominoSync(store) {
  let uid = null;
  let remote = null;
  let active = null;
  let lastRead = 0;
  let generation = 0;

  async function run(id, access, force, choice, started) {
    const isCurrent = () => generation===started;
    const local = records(access.readState());
    const baseline = access.readBaseline();
    if (force || !remote || Date.now()-lastRead>=60000) {
      const account = await store.readAccount(id);
      if (!isCurrent()) return;
      remote = new Map();
      if (account.preferences) remote.set(SETTINGS,account.preferences);
      for (const [key,value] of account.games) remote.set('game:'+key,value);
      lastRead=Date.now();
    }
    const imports = new Map();
    const nextBaseline = {...baseline};
    const conflicts = [];
    const keys = new Set([...local.keys(),...remote.keys(),...Object.keys(baseline)]);
    for (const key of [...keys].filter(key=>key!==SETTINGS).concat(SETTINGS)) {
      const onDevice = local.get(key) ?? 'null';
      const inCloud = remote.get(key);
      const payload = inCloud?.payload ?? 'null';
      const base = baseline[key];
      if (!inCloud && base?.revision) {
        conflicts.push(key);
        continue;
      }
      if (onDevice===payload) {
        if (inCloud) nextBaseline[key]={revision:inCloud.revision,hash:await checksum(payload)};
        continue;
      }
      const hash = await checksum(onDevice);
      const deviceChanged = base ? base.hash!==hash : local.has(key) &&
        (key!==SETTINGS || onDevice!==JSON.stringify(defaults));
      const cloudChanged = (inCloud?.revision ?? 0)!==(base?.revision ?? 0);
      if (cloudChanged && deviceChanged && !choice) {
        conflicts.push(key);
        continue;
      }
      if (cloudChanged && (!deviceChanged || choice==='cloud')) {
        imports.set(key,payload);
        nextBaseline[key]={revision:inCloud?.revision ?? 0,hash:await checksum(payload)};
        continue;
      }
      if (!deviceChanged) continue;
      if (!isCurrent()) return;
      const write = key===SETTINGS
        ? await store.writePreferences(id,JSON.parse(onDevice),inCloud?.revision ?? 0)
        : await store.writeGame(id,key.slice(5),JSON.parse(onDevice),inCloud?.revision ?? 0);
      if (!isCurrent()) return;
      if (!write.saved) {
        if (write.current) remote.set(key,write.current);
        else remote.delete(key);
        if ((write.current?.payload ?? 'null')!==onDevice) {
          conflicts.push(key);
          continue;
        }
      }
      const revision = write.saved ? write.revision : write.current?.revision ?? 0;
      remote.set(key,{revision,payload:onDevice});
      nextBaseline[key]={revision,hash};
    }

    if (!isCurrent()) return;
    const latest = records(access.readState());
    for (const [key,payload] of imports) {
      if ((latest.get(key) ?? 'null')===(local.get(key) ?? 'null')) latest.set(key,payload);
      else if (baseline[key]) nextBaseline[key]=baseline[key];
      else delete nextBaseline[key];
    }
    const next = {...access.readState(),...JSON.parse(latest.get(SETTINGS) ?? '{}')};
    const currentOrder = next.sessions.map(game=>'game:'+game.id);
    next.sessions = [...new Set([...currentOrder,...latest.keys()])].filter(key=>key.startsWith('game:'))
      .map(key=>JSON.parse(latest.get(key) ?? 'null')).filter(Boolean)
      .sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt)));
    if (!next.sessions.some(game=>game.id===next.activeId)) next.activeId=null;
    access.commit(next,nextBaseline);
    return {conflicts};
  }

  return {
    reset(id) {
      generation++;
      uid=id;
      remote=null;
      active=null;
      lastRead=0;
    },
    sync(id, access, force=false, choice=null) {
      if (id!==uid) throw new Error('Account changed');
      if (!active) {
        const task = run(id,access,force,choice,generation).finally(()=>{if(active===task)active=null;});
        active=task;
      }
      return active;
    },
  };
}
