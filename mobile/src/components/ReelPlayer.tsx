import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect } from 'react';
import { Image, Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { ORIGIN } from '@/lib/config';
import ReelArt from './ReelArt';

// Lecteurs intégrés officiels, configurés pour qu'aucun lien ne sorte de Tiloo.
// YouTube : mode de confidentialité renforcée (youtube-nocookie.com).
export function embedUrl(reel: any, muted = false) {
  const id = reel.embedId;
  if (reel.platform === 'youtube') {
    return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&enablejsapi=1&controls=0&rel=0&modestbranding=1&fs=0&disablekb=1&iv_load_policy=3&cc_load_policy=1&loop=1&playlist=${id}&origin=${encodeURIComponent(ORIGIN)}${muted ? '&mute=1' : ''}`;
  }
  if (reel.platform === 'tiktok') {
    return `https://www.tiktok.com/player/v1/${id}?autoplay=1&controls=0&description=0&music_info=0&rel=0&native_context_menu=0&closed_caption=1&loop=1${muted ? '&muted=1' : ''}`;
  }
  if (reel.platform === 'instagram') return `https://www.instagram.com/reel/${id}/embed/`;
  return null;
}

// Lecture automatique, comme sur TikTok et Instagram : on envoie « play » (et « son ») au lecteur dès qu'il est chargé,
// sans que l'enfant ait à toucher le bouton de lecture de la plateforme. Même code pour le web et le WebView.
const AUTOPLAY_JS = `function kick(win,platform,unmute){
  function send(m){try{win.postMessage(typeof m==='string'?m:JSON.stringify(m),'*')}catch(e){}}
  function run(){
    if(platform==='youtube'){
      send({event:'listening'});
      send({event:'command',func:'playVideo',args:''});
      if(unmute){send({event:'command',func:'unMute',args:''});send({event:'command',func:'setVolume',args:[100]})}
    }else if(platform==='tiktok'){
      send({'x-tiktok-player':true,type:'play'});
      if(unmute)send({'x-tiktok-player':true,type:'unMute'});
    }
  }
  [150,600,1300,2500,4000].forEach(function(t){setTimeout(run,t)});
}`;
// Le web exécute la même fonction ; sur mobile elle est injectée dans le WebView (pas de `new Function` sous Hermes).
const kickPlayer = (win: any, platform: string, unmute: boolean) => {
  try { new Function(`${AUTOPLAY_JS};kick(arguments[0],arguments[1],arguments[2]);`)(win, platform, unmute); } catch {}
};

const ALLOWED = /^(https:\/\/(www\.)?(youtube-nocookie\.com|youtube\.com\/embed|tiktok\.com\/player|instagram\.com\/(reel|p)\/[^/]+\/embed)|about:blank)/;
const isAllowed = (url: string) => ALLOWED.test(url) || url === `${ORIGIN}/` || url.startsWith(`${ORIGIN}/#`);

// YouTube refuse de lire une vidéo intégrée sans adresse d'origine (« erreur 153 ») : on charge le lecteur
// dans une page qui porte l'adresse de Tiloo, plein cadre et sans lien sortant.
const pageFor = (url: string, unmute: boolean) =>
  `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{position:fixed;inset:0;width:100%;height:100%;border:0}</style></head><body><iframe src="${url.replace(/&/g, '&amp;')}" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe><script>var f=document.querySelector('iframe'),U=${unmute};${AUTOPLAY_JS}f.addEventListener('load',function(){kick(f.contentWindow,'youtube',U)});</script></body></html>`;

function DemoVideo({ uri, playing, muted, onEnd }: { uri: string; playing: boolean; muted?: boolean; onEnd?: () => void }) {
  const player = useVideoPlayer({ uri }, (p) => {
    p.loop = !onEnd;
    p.muted = !!muted;
  });
  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [playing, player]);
  useEventListener(player, 'playToEnd', () => onEnd?.());
  return <VideoView player={player} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} contentFit="cover" nativeControls={false} />;
}

function Embed({ url, platform, unmute }: { url: string; platform: string; unmute: boolean }) {
  if (Platform.OS === 'web') {
    // Bac à sable : ni fenêtre, ni navigation vers la plateforme.
    return React.createElement('iframe', {
      src: url,
      onLoad: (e: any) => kickPlayer(e.target.contentWindow, platform, unmute),
      style: { border: 0, width: '100%', height: '100%', position: 'absolute', left: 0, top: 0 },
      allow: 'autoplay; encrypted-media',
      sandbox: 'allow-scripts allow-same-origin allow-presentation',
      referrerPolicy: 'strict-origin-when-cross-origin',
    });
  }
  return (
    <WebView
      source={url.includes('youtube') ? { html: pageFor(url, unmute), baseUrl: `${ORIGIN}/` } : { uri: url }}
      injectedJavaScript={platform === 'tiktok' ? `${AUTOPLAY_JS}kick(window,'tiktok',${unmute});true;` : undefined}
      style={{ flex: 1, backgroundColor: '#000' }}
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      allowsFullscreenVideo={false}
      setSupportMultipleWindows={false}
      allowsLinkPreview={false}
      scrollEnabled={false}
      bounces={false}
      originWhitelist={['https://*']}
      onShouldStartLoadWithRequest={(req) => isAllowed(req.url)}
    />
  );
}

// Un reel : vidéo hébergée par Tiloo (démonstration) ou lecteur intégré officiel ; illustration quand il n'est pas actif.
export default function ReelPlayer({ reel, active, paused, muted, onEnd }: { reel: any; active: boolean; paused?: boolean; muted?: boolean; onEnd?: () => void }) {
  // Sur le web, les navigateurs n'autorisent l'autoplay que muet : on démarre muet puis on rend le son aussitôt.
  const url = reel.platform !== 'demo' ? embedUrl(reel, muted || Platform.OS === 'web') : null;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: reel.color || '#1E2240', overflow: 'hidden' }}>
      {active && reel.platform === 'demo' && reel.mediaUrl ? <DemoVideo uri={`${ORIGIN}${reel.mediaUrl}`} playing={!paused} muted={muted} onEnd={onEnd} /> : null}
      {reel.thumbUrl && reel.platform !== 'demo' ? (
        <Image source={{ uri: reel.thumbUrl }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} resizeMode="cover" />
      ) : (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
          <ReelArt shape={reel.shape} color={reel.color} accent={reel.accent} width="100%" height="100%" transparent={active && reel.platform === 'demo'} />
        </View>
      )}
      {active && url && !paused ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
          <Embed url={url} platform={reel.platform} unmute={!muted} />
        </View>
      ) : null}
    </View>
  );
}
