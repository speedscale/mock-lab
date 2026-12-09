FROM python:3.13-alpine
WORKDIR /app
COPY server.py ./
ENV DB_PATH=/tmp/orders.db
EXPOSE 8082
USER nobody
CMD ["python", "server.py"]
