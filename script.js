const container = document.getElementById("canvas-container");

const colorInput = document.getElementById("color");
const sizeInput = document.getElementById("size");

let color = "#000000";
let brushSize = 5;
let erasing = false;
let drawing = false;

let layers = [];
let activeLayer = 0;
let history = [];

const WIDTH = 2000;
const HEIGHT = 1400;

// CREATE LAYER

function createLayer(name) {
    const canvas = document.createElement("canvas");

    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    canvas.className = "paint-layer";

    container.appendChild(canvas);

    return {
        name,
        canvas,
        ctx: canvas.getContext("2d"),
        opacity: 100,
        visible: true
    };
}

// INITIAL LAYERS

for (let i = 1; i <= 4; i++) {
    layers.push(createLayer("Layer " + i));
}

updateLayers();

// ACTIVE LAYER

function getLayer() {
    return layers[activeLayer];
}

// DRAWING

function getPosition(e) {
    const rect = container.getBoundingClientRect();

    return {
        x: (e.clientX - rect.left) * WIDTH / rect.width,
        y: (e.clientY - rect.top) * HEIGHT / rect.height
    };
}

function saveHistory() {
    history.push(layers.map(layer => ({
        image: layer.ctx.getImageData(0, 0, WIDTH, HEIGHT),
        opacity: layer.opacity,
        visible: layer.visible,
        name: layer.name
    })));

    if (history.length > 30) {
        history.shift();
    }
}

function startDrawing(e) {
    if (drawing) return;

    const layer = getLayer();

    if (!layer || !layer.visible) return;

    drawing = true;

    const canvas = layer.canvas;

    canvas.setPointerCapture(e.pointerId);

    saveHistory();

    const pos = getPosition(e);

    layer.ctx.beginPath();
    layer.ctx.moveTo(pos.x, pos.y);
    layer.ctx.lineTo(pos.x, pos.y);

    layer.ctx.strokeStyle = erasing ? "rgba(0,0,0,1)" : color;
    layer.ctx.lineWidth = brushSize;
    layer.ctx.lineCap = "round";
    layer.ctx.lineJoin = "round";

    if (erasing) {
        layer.ctx.globalCompositeOperation = "destination-out";
    }

    layer.ctx.stroke();
    layer.ctx.globalCompositeOperation = "source-over";
}

function moveDrawing(e) {
    if (!drawing) return;

    const layer = getLayer();
    const pos = getPosition(e);

    layer.ctx.lineTo(pos.x, pos.y);

    layer.ctx.strokeStyle = erasing ? "#000000" : color;
    layer.ctx.lineWidth = brushSize;
    layer.ctx.lineCap = "round";
    layer.ctx.lineJoin = "round";

    if (erasing) {
        layer.ctx.globalCompositeOperation = "destination-out";
    }

    layer.ctx.stroke();
    layer.ctx.globalCompositeOperation = "source-over";
}

function stopDrawing() {
    drawing = false;
}

container.addEventListener("pointerdown", e => {
    startDrawing(e);
});

container.addEventListener("pointermove", e => {
    moveDrawing(e);
});

container.addEventListener("pointerup", stopDrawing);
container.addEventListener("pointercancel", stopDrawing);

// COLOR AND BRUSH

colorInput.addEventListener("input", e => {
    color = e.target.value;
    erasing = false;
});

sizeInput.addEventListener("input", e => {
    brushSize = Number(e.target.value);
});

document.getElementById("eraser").addEventListener("click", () => {
    erasing = true;
});

// LAYER SYSTEM

function updateLayers() {
    const list = document.getElementById("layers-list");

    list.innerHTML = "";

    layers.forEach((layer, index) => {
        layer.canvas.style.display = layer.visible ? "block" : "none";
        layer.canvas.style.zIndex = index;

        layer.canvas.style.opacity = layer.opacity / 100;

        const item = document.createElement("div");

        item.className = "layer-item";

        if (index === activeLayer) {
            item.classList.add("active");
        }

        item.textContent =
            (layer.visible ? "👁 " : "🚫 ") + layer.name;

        item.addEventListener("click", () => {
            activeLayer = index;

            document.getElementById("layer-opacity").value =
                layer.opacity;

            document.getElementById("opacity-value").textContent =
                layer.opacity + "%";

            updateLayers();
        });

        list.appendChild(item);
    });

    const selected = getLayer();

    if (selected) {
        document.getElementById("layer-opacity").value =
            selected.opacity;

        document.getElementById("opacity-value").textContent =
            selected.opacity + "%";
    }
}

// ADD LAYER

document.getElementById("add-layer").addEventListener("click", () => {
    saveHistory();

    const layer = createLayer("Layer " + (layers.length + 1));

    layers.push(layer);
    activeLayer = layers.length - 1;

    updateLayers();
});

// DELETE LAYER

document.getElementById("delete-layer").addEventListener("click", () => {
    if (layers.length <= 1) {
        alert("You need at least one layer!");
        return;
    }

    saveHistory();

    layers[activeLayer].canvas.remove();

    layers.splice(activeLayer, 1);

    activeLayer = Math.max(0, activeLayer - 1);

    updateLayers();
});

// OPACITY

document.getElementById("layer-opacity").addEventListener("input", e => {
    const layer = getLayer();

    if (!layer) return;

    layer.opacity = Number(e.target.value);

    document.getElementById("opacity-value").textContent =
        layer.opacity + "%";

    layer.canvas.style.opacity = layer.opacity / 100;
});

// CLEAR

document.getElementById("clear").addEventListener("click", () => {
    saveHistory();

    const layer = getLayer();

    layer.ctx.clearRect(0, 0, WIDTH, HEIGHT);
});

// UNDO

document.getElementById("undo").addEventListener("click", () => {
    if (history.length === 0) return;

    const previous = history.pop();

    layers.forEach(layer => layer.canvas.remove());

    layers = previous.map(data => {
        const layer = createLayer(data.name);

        layer.ctx.putImageData(data.image, 0, 0);
        layer.opacity = data.opacity;
        layer.visible = data.visible;

        return layer;
    });

    activeLayer = Math.min(activeLayer, layers.length - 1);

    updateLayers();
});

// SAVE PNG

document.getElementById("save").addEventListener("click", () => {
    const output = document.createElement("canvas");

    output.width = WIDTH;
    output.height = HEIGHT;

    const outCtx = output.getContext("2d");

    layers.forEach(layer => {
        if (!layer.visible) return;

        outCtx.globalAlpha = layer.opacity / 100;

        outCtx.drawImage(layer.canvas, 0, 0);
    });

    outCtx.globalAlpha = 1;

    const link = document.createElement("a");

    link.download = "my-drawing.png";
    link.href = output.toDataURL("image/png");
    link.click();
});

// UPLOAD IMAGE

document.getElementById("upload").addEventListener("change", e => {
    const file = e.target.files[0];

    if (!file) return;

    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
        saveHistory();

        const layer = getLayer();

        layer.ctx.clearRect(0, 0, WIDTH, HEIGHT);

        const scale = Math.min(
            WIDTH / img.width,
            HEIGHT / img.height
        );

        const width = img.width * scale;
        const height = img.height * scale;

        layer.ctx.drawImage(
            img,
            (WIDTH - width) / 2,
            (HEIGHT - height) / 2,
            width,
            height
        );

        URL.revokeObjectURL(url);
    };

    img.onerror = () => {
        URL.revokeObjectURL(url);
        alert("Cannot open this image!");
    };

    img.src = url;
    e.target.value = "";
});
