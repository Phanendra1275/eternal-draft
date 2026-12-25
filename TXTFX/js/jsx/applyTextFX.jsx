/**
 * TXTFX — Apply Text FX (AEP Library, Silent Import)
 */

var extensionRoot = Folder($.fileName).parent.parent.parent.fsName;

function getTXTFXFolder() {
    for (var i = 1; i <= app.project.numItems; i++) {
        var item = app.project.item(i);
        if (item instanceof FolderItem && item.name === "TXTFX.aep") {
            return item;
        }
    }
    return null;
}
function getCameraLayer(comp) {
    for (var i = 1; i <= comp.numLayers; i++) {
        var l = comp.layer(i);
        if (l instanceof CameraLayer) {
            return l;
        }
    }
    return null;
}

function applyTextFX(fxName, lyricsText) {
    var activeComp = app.project.activeItem;

    if (!(activeComp && activeComp instanceof CompItem)) {
        alert("Open a composition first");
        return;
    }


var txFolder = getTXTFXFolder();

if (!txFolder) {
    var aepFile = new File(extensionRoot + "/assets/TXTFX.aep");

    if (!aepFile.exists) {
        alert("TXTFX.aep not found");
        return;
    }

    app.project.importFile(new ImportOptions(aepFile));

    // wait for AE to register imported items
    app.scheduleTask(
        "applyTextFX_apply('" + fxName + "','" + lyricsText.replace(/'/g, "\\'") + "')",
        150,
        false
    );
} else {
    applyTextFX_apply(fxName, lyricsText);
}
}

function applyTextFX_apply(fxName, lyricsText) {
    app.beginUndoGroup("TXTFX Apply");

    var activeComp = app.project.activeItem;
    if (!(activeComp && activeComp instanceof CompItem)) {
        alert("Lost active composition");
        app.endUndoGroup();
        return;
    }

// FX → Comp mapping
    var fxMap = {
    "txt1": "TXT 1",
    "txt2": "TXT 2",
    "txt3": "TXT 3",
    "txt4": "TXT 4",
    "txt5": "TXT 5",
    "txt6": "TXT 6",
    "txt7": "TXT 7",
    "txt8": "TXT 8",
    "txt9": "TXT 9",
    "txt10": "TXT 10",
    "txt11": "TXT 11",
    "txt12": "TXT 12",
    "txt13": "TXT 13",
    "txt14": "TXT 14",
    "txt15": "TXT 15",
    "txt16": "TXT 16",
    "txt17": "TXT 17",
    "txt18": "TXT 18",
    "txt19": "TXT 19",
    "txt20": "TXT 20",
    "txt21": "TXT 21",
    "txt22": "TXT 22"
};

    var sourceCompName = fxMap[fxName];
    if (!sourceCompName) {
        alert("This animation is not available yet");
        app.endUndoGroup();
        return;
    }

    // Find source comp (anywhere in project)
    var sourceComp = null;
    for (var i = 1; i <= app.project.numItems; i++) {
        var item = app.project.item(i);
        if (item instanceof CompItem && item.name === sourceCompName) {
            sourceComp = item;
            break;
        }
    }

    if (!sourceComp) {
        alert("Source animation not found");
        app.endUndoGroup();
        return;
    }

// Deselect all layers in active comp
for (var i = 1; i <= activeComp.numLayers; i++) {
    activeComp.layer(i).selected = false;
}
var uniqueComp = sourceComp.duplicate();
var displayName = sourceCompName.replace("Lyrics", "TXT");
var count = 0;
for (var i = 1; i <= app.project.numItems; i++) {
    if (app.project.item(i).name.indexOf(displayName) === 0) count++;
}
uniqueComp.name = displayName + (count > 1 ? " (" + count + ")" : "");
var insertedLayer = activeComp.layers.add(uniqueComp);insertedLayer.startTime = activeComp.time;
// ── Auto-scale to match comp resolution ──────────────────────────────
var scaleFactor = (activeComp.width / uniqueComp.width) * 100;
if (scaleFactor !== 100) {
    insertedLayer.property("Scale").setValue([scaleFactor, scaleFactor, scaleFactor]);
}
// Parse comma-separated lyrics
var words = [];
if (lyricsText && lyricsText.length > 0) {
    var split = lyricsText.split(",");
    for (var i = 0; i < split.length; i++) {
        var clean = split[i].replace(/^\s+|\s+$/g, "");
        if (clean.length > 0) words.push(clean);
    }
}
while (words.length < 3) words.push("");
if (words.length > 3) words = words.slice(0, 3);

// Apply to first 3 text layers inside the inserted comp
var nestedComp = insertedLayer.source;
var textIndex = 0;

for (var i = 1; i <= nestedComp.numLayers; i++) {
    var layer = nestedComp.layer(i);
    if (layer instanceof TextLayer && textIndex < 3) {
        var textProp = layer.property("Source Text");
        var textDoc = textProp.value;
        textDoc.text = words[textIndex];
        textProp.setValue(textDoc);
        textIndex++;
    }
}

    app.endUndoGroup();
}
function buildLyricsFromTrackedSolid() {
    var comp = app.project.activeItem;

    if (!(comp && comp instanceof CompItem)) {
        alert("Open the tracked composition.");
        return;
    }

    var cam = getCameraLayer(comp);
    if (!cam) {
        alert("Camera not found. Create camera first.");
        return;
    }

    // ── Require user to select the solid tracking point ──────────────────
    if (comp.selectedLayers.length !== 1) {
        alert("Select your tracking solid in the timeline first, then click Build From Tracking Point.");
        return;
    }

    var solidLayer = comp.selectedLayers[0];

    if (
        !(solidLayer instanceof AVLayer) ||
        !(solidLayer.source && solidLayer.source.mainSource instanceof SolidSource) ||
        !solidLayer.threeDLayer
    ) {
        alert("Selected layer is not a 3D solid.\nSelect the solid created by your camera tracker and try again.");
        return;
    }

    app.beginUndoGroup("TXTFX Build Lyrics From Track");
// ── Trim solid to length of layer underneath it ───────────────────────
    try {
        var layerBelow = comp.layer(solidLayer.index + 1);
        solidLayer.inPoint  = layerBelow.inPoint;
        solidLayer.outPoint = layerBelow.outPoint;
    } catch(e) {}
    
    // ── Auto-find the most recently added, unlocked TXT layer ─────────────
    var lyricsLayer = null;
    for (var i = 1; i <= comp.numLayers; i++) {
        var l = comp.layer(i);
        if (
            l instanceof AVLayer &&
            l.source instanceof CompItem &&
            l.source.name.indexOf("TXT") === 0 &&
            l.comment !== "TXTFX_LOCKED"
        ) {
            lyricsLayer = l;
            break;
        }
    }

    if (!lyricsLayer) {
        alert("No unlocked TXT layer found.\nApply a TXT animation from the TXTFX tab first.");
        app.endUndoGroup();
        return;
    }

    if (!lyricsLayer.threeDLayer) {
        lyricsLayer.threeDLayer = true;
    }

    // Copy position from selected solid
    var pos = solidLayer.property("Position").value;
    lyricsLayer.property("Position").setValue(pos);

    // Scale based on camera distance
    var camPos = cam.property("Position").value;
    var d = Math.sqrt(
        Math.pow(pos[0] - camPos[0], 2) +
        Math.pow(pos[1] - camPos[1], 2) +
        Math.pow(pos[2] - camPos[2], 2)
    );

    var referenceDistance = 1000;
    var referenceScale = 100;
    var s = (d / referenceDistance) * referenceScale;
    lyricsLayer.property("Scale").setValue([s, s, s]);

    solidLayer.enabled = false;
    lyricsLayer.comment = "TXTFX_LOCKED";

    app.endUndoGroup();
}
function unlockLyricsLayer(layer) {
    layer.comment = "";
}

function add3DCameraTrackerToSelectedLayer() {
    var comp = app.project.activeItem;

    if (!(comp && comp instanceof CompItem)) {
        alert("Open a composition first.");
        return;
    }

    if (comp.selectedLayers.length !== 1) {
        alert("Select ONE footage layer.");
        return;
    }

    var layer = comp.selectedLayers[0];

    if (!(layer instanceof AVLayer)) {
        alert("Selected layer must be footage.");
        return;
    }

    app.beginUndoGroup("Add 3D Camera Tracker");

    // VERY IMPORTANT: layer must be selected + active
    comp.selectedLayers[0].selected = true;

    // Run menu command: Animation → Track Camera
    var cmd = app.findMenuCommandId("Track Camera");

    if (cmd !== 0) {
        app.executeCommand(cmd);
    } else {
        alert("Track Camera command not found.");
    }

    app.endUndoGroup();
}
