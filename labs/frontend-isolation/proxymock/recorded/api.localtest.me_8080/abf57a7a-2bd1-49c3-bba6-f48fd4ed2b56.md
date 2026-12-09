### REQUEST ###
```
GET http://api.localtest.me:8080/catalog/products?page=1&pageSize=8 HTTP/1.1
Accept: */*
Accept-Encoding: gzip\, deflate
Accept-Language: en-US
Cache-Control: no-cache
Host: api.localtest.me:8080
Origin: http://localhost:4173
Pragma: no-cache
Proxy-Connection: keep-alive
Referer: http://localhost:4173/
User-Agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML\, like Gecko) HeadlessChrome/151.0.7922.34 Safari/537.36
X-Client-Version: web-1.4.0
```

```
```

### RESPONSE ###
```
HTTP/1.1 200 OK
Access-Control-Allow-Headers: authorization\, content-type\, x-client-version
Access-Control-Allow-Methods: GET\, POST\, OPTIONS
Access-Control-Allow-Origin: *
Access-Control-Max-Age: 600
Connection: keep-alive
Content-Type: application/json
Date: Tue\, 08 Dec 2026 20:32:58 GMT
Keep-Alive: timeout=5
```

```json
{
  "items": [
    {
      "category": "apparel",
      "featured": false,
      "id": "argo-jacket",
      "image": "🧥",
      "name": "Argo Rain Jacket",
      "price": 89,
      "rating": 4.4
    },
    {
      "category": "drinkware",
      "featured": false,
      "id": "cilium-bottle",
      "image": "🧴",
      "name": "Cilium Water Bottle",
      "price": 28,
      "rating": 4.5
    },
    {
      "category": "stickers",
      "featured": true,
      "id": "sticker-pack",
      "image": "🏷️",
      "name": "Cloud Native Sticker Pack",
      "price": 8,
      "rating": 4.9
    },
    {
      "category": "apparel",
      "featured": false,
      "id": "envoy-socks",
      "image": "🧦",
      "name": "Envoy Proxy Socks",
      "price": 14,
      "rating": 4.2
    },
    {
      "category": "stickers",
      "featured": false,
      "id": "falco-sticker",
      "image": "🦅",
      "name": "Falco Holographic Sticker",
      "price": 4,
      "rating": 4.6
    },
    {
      "category": "stickers",
      "featured": false,
      "id": "gitops-sticker",
      "image": "🔁",
      "name": "GitOps Sticker Sheet",
      "price": 6,
      "rating": 4.4
    },
    {
      "category": "apparel",
      "featured": false,
      "id": "helm-tee",
      "image": "👕",
      "name": "Helm Chart Tee",
      "price": 24,
      "rating": 4.5
    },
    {
      "category": "desk",
      "featured": false,
      "id": "istio-lamp",
      "image": "💡",
      "name": "Istio Sail Desk Lamp",
      "price": 74,
      "rating": 4.5
    }
  ],
  "page": 1,
  "pageSize": 8,
  "total": 18,
  "totalPages": 3
}
```

### SIGNATURE ###
```
http:host is api.localtest.me
http:method is GET
http:queryparams:page is 1
http:queryparams:pageSize is 8
http:url is /catalog/products
```

### METADATA ###
```
direction: OUT
uuid: abf57a7a-2bd1-49c3-bba6-f48fd4ed2b56
ts: 2026-12-08T20:32:58.085149Z
duration: 1ms
elapsed: 9µs
tags: captureMode=proxy, decoded=true, file=/var/folders/9v/dysbxfw966x15hjkry6z1p4w0000gn/T/proxymock-journeys-record-1647886673/raw/api.localtest.me/2026-12-08_20-32-58.085149Z.md, k8sAppLabel=my-app, proxyProtocol=tcp:http, proxyType=dual, proxyVersion=v2.5.1564-1-g7be1c0dd9, sequence=23, source=goproxy
```

### INTERNAL - DO NOT MODIFY ###
```
json: {"msgType":"rrpair","resource":"my-app","ts":"2026-12-08T20:32:58.085149Z","l7protocol":"http","duration":1,"elapsed":"0.000009s","tags":{"captureMode":"proxy","decoded":"true","file":"/var/folders/9v/dysbxfw966x15hjkry6z1p4w0000gn/T/proxymock-journeys-record-1647886673/raw/api.localtest.me/2026-12-08_20-32-58.085149Z.md","k8sAppLabel":"my-app","proxyLocation":"out","proxyProtocol":"tcp:http","proxyType":"dual","proxyVersion":"v2.5.1564-1-g7be1c0dd9","sequence":"23","source":"goproxy"},"uuid":"q/V6eivRScO7pvSP1O0rVg==","direction":"OUT","cluster":"undefined","namespace":"undefined","service":"my-app","command":"GET","location":"/catalog/products","status":"200","http":{"req":{"url":"/catalog/products","uri":"/catalog/products?page=1&pageSize=8","version":"1.1","method":"GET","host":"api.localtest.me:8080"},"res":{"contentType":"application/json","statusCode":200,"statusMessage":"200 OK"}},"signature":{"http:host":"YXBpLmxvY2FsdGVzdC5tZQ==","http:method":"R0VU","http:queryparams:page":"MQ==","http:queryparams:pageSize":"OA==","http:url":"L2NhdGFsb2cvcHJvZHVjdHM="},"netinfo":{"id":"23","startTime":"2026-12-08T20:32:58.083016Z","downstream":{"established":"2026-12-08T20:32:58.083016Z","ipAddress":"127.0.0.1","port":55218},"upstream":{"port":8080,"hostname":"api.localtest.me"},"direction":"EGRESS"}}
```
<!-- speedscale rrpair markdown v2.1 -->
