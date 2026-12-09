### REQUEST ###
```
GET http://api.localtest.me:8080/shipping/estimate?zip=94107 HTTP/1.1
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
  "carrier": "Parcel Post",
  "businessDays": 2
}
```

### SIGNATURE ###
```
http:host is api.localtest.me
http:method is GET
http:queryparams:zip is 94107
http:url is /shipping/estimate
```

### METADATA ###
```
direction: OUT
uuid: def33c14-8053-40dc-be9a-ce5a1df7afe1
ts: 2026-12-08T20:32:58.148982Z
duration: 1ms
elapsed: 13µs
tags: captureMode=proxy, decoded=true, file=/var/folders/9v/dysbxfw966x15hjkry6z1p4w0000gn/T/proxymock-journeys-record-1647886673/raw/api.localtest.me/2026-12-08_20-32-58.148982Z.md, k8sAppLabel=my-app, proxyProtocol=tcp:http, proxyType=dual, proxyVersion=v2.5.1564-1-g7be1c0dd9, sequence=25, source=goproxy
```

### INTERNAL - DO NOT MODIFY ###
```
json: {"msgType":"rrpair","resource":"my-app","ts":"2026-12-08T20:32:58.148982Z","l7protocol":"http","duration":1,"elapsed":"0.000013s","tags":{"captureMode":"proxy","decoded":"true","file":"/var/folders/9v/dysbxfw966x15hjkry6z1p4w0000gn/T/proxymock-journeys-record-1647886673/raw/api.localtest.me/2026-12-08_20-32-58.148982Z.md","k8sAppLabel":"my-app","proxyLocation":"out","proxyProtocol":"tcp:http","proxyType":"dual","proxyVersion":"v2.5.1564-1-g7be1c0dd9","sequence":"25","source":"goproxy"},"uuid":"3vM8FIBTQNy+ms5aHfev4Q==","direction":"OUT","cluster":"undefined","namespace":"undefined","service":"my-app","command":"GET","location":"/shipping/estimate","status":"200","http":{"req":{"url":"/shipping/estimate","uri":"/shipping/estimate?zip=94107","version":"1.1","method":"GET","host":"api.localtest.me:8080"},"res":{"contentType":"application/json","statusCode":200,"statusMessage":"200 OK"}},"signature":{"http:host":"YXBpLmxvY2FsdGVzdC5tZQ==","http:method":"R0VU","http:queryparams:zip":"OTQxMDc=","http:url":"L3NoaXBwaW5nL2VzdGltYXRl"},"netinfo":{"id":"25","startTime":"2026-12-08T20:32:58.147322Z","downstream":{"established":"2026-12-08T20:32:58.147322Z","ipAddress":"127.0.0.1","port":55225},"upstream":{"port":8080,"hostname":"api.localtest.me"},"direction":"EGRESS"}}
```
<!-- speedscale rrpair markdown v2.1 -->
