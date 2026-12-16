# Litter detection

Open `/bilderkennung` to try the detector with a photo. When reporting, you can analyze the same before-photo to suggest categories, then correct the marks or edit the report categories directly. A single photo can contain several marked objects.

The detector runs in a browser worker using [quantized OWLv2](https://huggingface.co/onnx-community/owlv2-base-patch16-ONNX). The browser downloads approximately 163 MB of model weights from Hugging Face when needed and may fetch WebAssembly runtime files from jsDelivr. The detection step processes the pixels locally. When the volunteer saves a report, the app uploads the chosen evidence photo to the project's private Supabase bucket.

The model can miss small or obscured objects and suggest the wrong categories. The cleanup's status follows the human review workflow.

## Local training from corrections

Change an object's category or choose **Kein Müll**, then select **Korrekturen als Trainingsdaten speichern**. The app stores the corrected label with colour, edge and shape features from the object crop in this browser's IndexedDB. Photos remain subject to the existing reporting workflow.

On the next analysis, OWLv2 proposes object locations and a nearest-neighbour classifier compares their visual features with the saved training examples. Close matches can change the category. A clear match to a **Kein Müll** correction can suppress a false positive. This local classifier learns categories for detected regions. Finding objects that OWLv2 missed would require training the detector itself. Toggle **Gespeicherte Korrekturen anwenden** off and analyse again to compare with the baseline.

## Difficulty at intake

Adding a photo to a new report starts the image analysis. The app combines the result with what the reporter observed on site. A report receives level 1 for an individual, level 2 for a group, or level 3 for a specialist service. Detected hazards, bulky items, uncertain reports and unavailable image analysis lead to level 3. The photo cannot reliably establish an item's size or rule out hazards.

The database computes the level and blocks volunteer participation and submissions on level 3 reports. The map links those cases to the Aachener Mängelmelder. Existing reports retain their previous workflow. The classification applies at intake and the existing review workflow handles completed cleanups.
