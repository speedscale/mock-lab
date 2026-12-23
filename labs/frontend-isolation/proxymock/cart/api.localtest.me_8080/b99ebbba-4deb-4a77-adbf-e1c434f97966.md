### REQUEST ###
```
GET http://api.localtest.me:8080/catalog/categories HTTP/1.1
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
Date: Wed\, 23 Dec 2026 19:51:52 GMT
Keep-Alive: timeout=5
```

```json
[
  {
    "id": "apparel",
    "name": "Apparel"
  },
  {
    "id": "drinkware",
    "name": "Drinkware"
  },
  {
    "id": "stickers",
    "name": "Stickers"
  },
  {
    "id": "desk",
    "name": "Desk"
  }
]
```

### SIGNATURE ###
```
http:host is api.localtest.me
http:method is GET
http:queryparams is -NONE-
http:url is /catalog/categories
```

### METADATA ###
```
direction: OUT
uuid: b99ebbba-4deb-4a77-adbf-e1c434f97966
ts: 2026-12-23T19:51:52.376331Z
duration: 1ms
elapsed: 13µs
tags: captureMode=proxy, decoded=true, file=/var/folders/9v/dysbxfw966x15hjkry6z1p4w0000gn/T/proxymock-journeys-record-1193757228/raw/api.localtest.me/2026-12-23_19-51-52.376331Z.md, k8sAppLabel=my-app, proxyProtocol=tcp:http, proxyType=dual, proxyVersion=undefined, sequence=20, source=goproxy
```

### INTERNAL - DO NOT MODIFY ###
```
json: {"msgType":"rrpair","resource":"my-app","ts":"2026-12-23T19:51:52.376331Z","l7protocol":"http","duration":1,"elapsed":"0.000013s","tags":{"captureMode":"proxy","decoded":"true","file":"/var/folders/9v/dysbxfw966x15hjkry6z1p4w0000gn/T/proxymock-journeys-record-1193757228/raw/api.localtest.me/2026-12-23_19-51-52.376331Z.md","k8sAppLabel":"my-app","proxyLocation":"out","proxyProtocol":"tcp:http","proxyType":"dual","proxyVersion":"undefined","sequence":"20","source":"goproxy"},"uuid":"uZ67uk3rSnetv+HENPl5Zg==","direction":"OUT","cluster":"undefined","namespace":"undefined","service":"my-app","command":"GET","location":"/catalog/categories","status":"200","dlpModified":false,"dlpRule":"llm-keys","http":{"req":{"url":"/catalog/categories","uri":"/catalog/categories","version":"1.1","method":"GET","host":"api.localtest.me:8080"},"res":{"contentType":"application/json","statusCode":200,"statusMessage":"200 OK"}},"signature":{"http:host":"YXBpLmxvY2FsdGVzdC5tZQ==","http:method":"R0VU","http:queryparams":"","http:url":"L2NhdGFsb2cvY2F0ZWdvcmllcw=="},"netinfo":{"id":"20","startTime":"2026-12-23T19:51:52.373461Z","downstream":{"established":"2026-12-23T19:51:52.373461Z","ipAddress":"127.0.0.1","port":58756},"upstream":{"port":8080,"hostname":"api.localtest.me"},"direction":"EGRESS"}}
```
<!-- speedscale rrpair markdown v2.1 -->
