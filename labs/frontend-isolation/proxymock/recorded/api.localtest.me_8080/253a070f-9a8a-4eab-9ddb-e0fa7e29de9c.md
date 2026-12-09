### REQUEST ###
```
GET http://api.localtest.me:8080/catalog/products/etcd-mug HTTP/1.1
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
Date: Tue\, 08 Dec 2026 20:32:59 GMT
Keep-Alive: timeout=5
```

```json
{
  "category": "drinkware",
  "description": "Holds 350 ml. Agrees with itself on that.",
  "featured": true,
  "id": "etcd-mug",
  "image": "☕",
  "name": "etcd Consensus Mug",
  "price": 16,
  "rating": 4.7,
  "reviews": [
    {
      "author": "Sam",
      "rating": 5,
      "text": "Exactly what the cluster ordered."
    }
  ],
  "stock": 80
}
```

### SIGNATURE ###
```
http:host is api.localtest.me
http:method is GET
http:queryparams is -NONE-
http:url is /catalog/products/etcd-mug
```

### METADATA ###
```
direction: OUT
uuid: 253a070f-9a8a-4eab-9ddb-e0fa7e29de9c
ts: 2026-12-08T20:32:59.257105Z
duration: 1ms
elapsed: 9µs
tags: captureMode=proxy, decoded=true, file=/var/folders/9v/dysbxfw966x15hjkry6z1p4w0000gn/T/proxymock-journeys-record-1647886673/raw/api.localtest.me/2026-12-08_20-32-59.257105Z.md, k8sAppLabel=my-app, proxyProtocol=tcp:http, proxyType=dual, proxyVersion=v2.5.1564-1-g7be1c0dd9, sequence=33, source=goproxy
```

### INTERNAL - DO NOT MODIFY ###
```
json: {"msgType":"rrpair","resource":"my-app","ts":"2026-12-08T20:32:59.257105Z","l7protocol":"http","duration":1,"elapsed":"0.000009s","tags":{"captureMode":"proxy","decoded":"true","file":"/var/folders/9v/dysbxfw966x15hjkry6z1p4w0000gn/T/proxymock-journeys-record-1647886673/raw/api.localtest.me/2026-12-08_20-32-59.257105Z.md","k8sAppLabel":"my-app","proxyLocation":"out","proxyProtocol":"tcp:http","proxyType":"dual","proxyVersion":"v2.5.1564-1-g7be1c0dd9","sequence":"33","source":"goproxy"},"uuid":"JToHD5qKTqud2+D6finenA==","direction":"OUT","cluster":"undefined","namespace":"undefined","service":"my-app","command":"GET","location":"/catalog/products/etcd-mug","status":"200","http":{"req":{"url":"/catalog/products/etcd-mug","uri":"/catalog/products/etcd-mug","version":"1.1","method":"GET","host":"api.localtest.me:8080"},"res":{"contentType":"application/json","statusCode":200,"statusMessage":"200 OK"}},"signature":{"http:host":"YXBpLmxvY2FsdGVzdC5tZQ==","http:method":"R0VU","http:queryparams":"","http:url":"L2NhdGFsb2cvcHJvZHVjdHMvZXRjZC1tdWc="},"netinfo":{"id":"33","startTime":"2026-12-08T20:32:59.256145Z","downstream":{"established":"2026-12-08T20:32:59.256145Z","ipAddress":"127.0.0.1","port":55241},"upstream":{"port":8080,"hostname":"api.localtest.me"},"direction":"EGRESS"}}
```
<!-- speedscale rrpair markdown v2.1 -->
