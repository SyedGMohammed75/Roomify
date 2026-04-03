import { useLocation, useParams } from "react-router";

const VisualizerId = () => {
    const { id } = useParams();
        const location = useLocation();
        const imageData = location.state?.image as string | undefined;

    return (
        <div>
            Visualizer: {id}
            {imageData && <img src={imageData} alt="Uploaded floor plan" />}
        </div>
    );
};