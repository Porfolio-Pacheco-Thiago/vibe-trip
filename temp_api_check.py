import json

with open('docs/openapi.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

print("=" * 80)
print("RESTAURANT ENDPOINT - GET /api/v1/restaurants/")
print("=" * 80)

rest_params = data['paths']['/api/v1/restaurants/']['get']['parameters']
for param in rest_params:
    print(f"\n{param['name']}:")
    print(f"  - Type: {param['in']}")
    print(f"  - Description: {param.get('description', 'N/A')}")
    if 'schema' in param:
        schema = param['schema']
        if 'type' in schema:
            print(f"  - Schema type: {schema['type']}")
        if 'anyOf' in schema:
            types = [t.get('type', str(t)) for t in schema['anyOf']]
            print(f"  - Schema types: {types}")

print("\n" + "=" * 80)
print("TOUR ENDPOINT - GET /api/v1/tours/")
print("=" * 80)

tour_params = data['paths']['/api/v1/tours/']['get']['parameters']
for param in tour_params:
    print(f"\n{param['name']}:")
    print(f"  - Type: {param['in']}")
    print(f"  - Description: {param.get('description', 'N/A')}")
    if 'schema' in param:
        schema = param['schema']
        if 'type' in schema:
            print(f"  - Schema type: {schema['type']}")
        if 'anyOf' in schema:
            types = [t.get('type', str(t)) for t in schema['anyOf']]
            print(f"  - Schema types: {types}")

print("\n" + "=" * 80)
print("SUMMARY")
print("=" * 80)

print("\n✅ RestaurantOut fields:")
rest_fields = data['components']['schemas']['RestaurantOut']['properties']
location_fields = ['country', 'locality', 'postal_code', 'formatted_address', 'latitude', 'longitude']
for field in location_fields:
    if field in rest_fields:
        print(f"  ✓ {field}")

print("\n✅ TourOut fields:")
tour_fields = data['components']['schemas']['TourOut']['properties']
for field in location_fields:
    if field in tour_fields:
        print(f"  ✓ {field}")

print("\n✅ Both endpoints support:")
common_filters = ['min_lat', 'max_lat', 'min_lng', 'max_lng', 'lat', 'lng', 'radius']
restaurant_filter_names = [p['name'] for p in rest_params]
tour_filter_names = [p['name'] for p in tour_params]
for filter_name in common_filters:
    rest = '✓' if filter_name in restaurant_filter_names else '✗'
    tour = '✓' if filter_name in tour_filter_names else '✗'
    print(f"  {filter_name}: Restaurant={rest}, Tours={tour}")
