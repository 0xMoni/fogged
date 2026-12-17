#!/bin/sh
# create the table in DynamoDB Local (docker run -p 8000:8000 amazon/dynamodb-local)
AWS_ACCESS_KEY_ID=local AWS_SECRET_ACCESS_KEY=local aws dynamodb create-table \
  --endpoint-url http://localhost:8000 --region ap-southeast-2 \
  --table-name fogged --billing-mode PAY_PER_REQUEST \
  --attribute-definitions AttributeName=pk,AttributeType=S AttributeName=sk,AttributeType=S \
  --key-schema AttributeName=pk,KeyType=HASH AttributeName=sk,KeyType=RANGE \
  --query TableDescription.TableStatus --output text
