// Retire the previous offline cache before loading private data.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await caches.delete('dinh-gia-v1');
 await self.registration.unregister();
 await self.clients.claim();
})()));
