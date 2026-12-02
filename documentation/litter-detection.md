# Litter detection

Open `/bilderkennung` to try the detector with a photo. When reporting, you can analyze the same before-photo to suggest categories, then correct the marks or edit the report categories directly. A single photo can contain several marked objects.

The detector runs in a browser worker using [quantized OWLv2](https://huggingface.co/onnx-community/owlv2-base-patch16-ONNX). The browser downloads approximately 163 MB of model weights from Hugging Face when needed and may fetch WebAssembly runtime files from jsDelivr. The detection step processes the pixels locally. When the volunteer saves a report, the app uploads the chosen evidence photo to the project's private Supabase bucket.

The model can miss small or obscured objects and suggest the wrong categories. The cleanup's status follows the human review workflow.
