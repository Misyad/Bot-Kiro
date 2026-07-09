#!/bin/bash
# Generate 100 account list for bulk add

OUTPUT_FILE="akun-all.txt"

echo "📝 Generating 100 accounts to $OUTPUT_FILE..."

# Generate lotti1-100@cindohub.com with password Cobacoba
> "$OUTPUT_FILE"
for i in {1..100}; do
  echo "lotti${i}@cindohub.com|Cobacoba" >> "$OUTPUT_FILE"
done

echo "✅ Generated $(wc -l < "$OUTPUT_FILE") accounts"
echo "📋 Preview first 5 accounts:"
head -5 "$OUTPUT_FILE"
echo "..."
echo "📋 Preview last 5 accounts:"
tail -5 "$OUTPUT_FILE"
