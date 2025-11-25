from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

from .serializers import AnalyzeRequestSerializer
from .scoring import analyze_tasks

class AnalyzeTasksView(APIView):
    def post(self, request):
        serializer = AnalyzeRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        tasks_data = serializer.validated_data["tasks"]
        strategy = serializer.validated_data.get("strategy", "smart_balance")

        analyzed, cycles = analyze_tasks(tasks_data, strategy)
        payload = {
            "strategy": strategy,
            "has_cycles": bool(cycles),
            "cycle_nodes": cycles,
            "tasks": analyzed,
        }
        return Response(payload, status=status.HTTP_200_OK)

class SuggestTasksView(APIView):
    def post(self, request):
        serializer = AnalyzeRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        tasks_data = serializer.validated_data["tasks"]
        strategy = serializer.validated_data.get("strategy", "smart_balance")

        analyzed, cycles = analyze_tasks(tasks_data, strategy)
        top_three = analyzed[:3]
        payload = {
            "strategy": strategy,
            "has_cycles": bool(cycles),
            "cycle_nodes": cycles,
            "suggested": top_three,
        }
        return Response(payload, status=status.HTTP_200_OK)

    def get(self, request):
        return Response(
            {
                "detail": "POST a payload with 'tasks' and optional 'strategy' to get top 3 suggestions."
            },
            status=status.HTTP_200_OK,
        )
