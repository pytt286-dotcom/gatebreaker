# The big food list (app/js/foods-more.js)

The list is generated. To add or change a food, edit the text files here and run the script.

1. Download three CSV files from https://fdc.nal.usda.gov/fdc-datasets/ (USDA FoodData Central, public domain):
   `FoodData_Central_sr_legacy_food_csv_2018-04.zip`, `FoodData_Central_survey_food_csv_2024-10-31.zip`,
   `FoodData_Central_foundation_food_csv_2025-12-18.zip`. Unzip them side by side in one folder.
2. `USDA=/that/folder python3 tools/foods/load.py` (reads the CSV files once, writes `all.json` next to them)
3. `USDA=/that/folder python3 tools/foods/build.py` (writes `app/js/foods-more.js`, prints anything that looks wrong)
4. `node --test tests/foods.test.mjs`

- `spec/*.txt`: one food per line. Single foods: `English|Thai|USDA name or id, or =kcal,protein,carbs,fat,fibre,sugar,sodium,potassium,sat fat,cholesterol|usual grams|measures|other words`.
  Dishes (recipe sections): `English|Thai|usual grams|measures|other words|ingredient:grams,ingredient:grams`.
- `ingredients.txt`: what the recipes are made of, per 100 g. `base-units.txt`: measures for the foods in `foods.js`.
- The script applies the coach's rule: calories, sugar, sodium, saturated fat and cholesterol a little high; protein, fibre and potassium a little low.
- Thai dishes are worked out from typical street-food recipes. Nothing is copied from the Mahidol (INMU) tables, which are copyrighted.
